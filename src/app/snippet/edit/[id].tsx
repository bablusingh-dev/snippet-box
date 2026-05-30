import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  FlatList,
  ActivityIndicator,
  useColorScheme,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useToast } from '@/components/toast';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  Code,
  Tag,
  Plus,
  Image as ImageIcon,
  Trash2,
  ChevronLeft,
  Check,
  Sparkles,
  Edit,
} from 'lucide-react-native';
import { formatCodeOffline } from '@/utils/format';
import { generateCodeExplanation } from '@/utils/ai';
import { getSnippetById, updateSnippet, addAttachment, getAttachments, deleteAttachment, SnippetAttachment } from '@/utils/db';
import { saveAttachmentFile, deleteFile } from '@/utils/fs';
import { Colors, Spacing, Fonts } from '@/constants/theme';

const LANGUAGES = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Rust',
  'Go',
  'HTML',
  'CSS',
  'C++',
  'Java',
  'SQL',
  'Shell',
  'Other',
];

interface LocalAttachment {
  id?: number;
  uri: string;
  name: string;
  isNew: boolean;
}

export default function EditSnippetScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { showToast } = useToast();
  const systemScheme = useColorScheme();
  const activeColors = Colors[systemScheme === 'dark' ? 'dark' : 'light'];

  const [snippetId, setSnippetId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('TypeScript');
  const [tagsInput, setTagsInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isFormattingAI, setIsFormattingAI] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const startEditing = () => {
    setIsEditing(true);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  };

  const handleFormatCodeOffline = () => {
    if (!code.trim()) return;
    const formatted = formatCodeOffline(code, language);
    setCode(formatted);
  };

  const handleFormatCodeAI = async () => {
    if (!code.trim()) return;
    setIsFormattingAI(true);
    try {
      const response = await generateCodeExplanation(code, language, 'format');
      if (response.success && response.text.trim()) {
        let cleanedCode = response.text;
        if (cleanedCode.includes('```')) {
          const match = cleanedCode.match(/```(?:\w+)?\n([\s\S]*?)```/);
          if (match && match[1]) {
            cleanedCode = match[1];
          } else {
            cleanedCode = cleanedCode.replace(/```/g, '');
          }
        }
        setCode(cleanedCode);
        showToast('Snippet formatted with Gemini AI!', 'success');
      } else {
        showToast(response.error || 'AI Formatting Failed', 'error');
      }
    } catch (e: any) {
      showToast(`AI format failed: ${e.message}`, 'error');
    } finally {
      setIsFormattingAI(false);
    }
  };

  const renderHighlightedCode = (rawCode: string) => {
    const tokens = rawCode.split(
      /(\s+)|([{}()[\],.;])|(".*?"|'.*?'|`.*?`)|(\/\/.*|\/\*[\s\S]*?\*\/)|(\b(?:const|let|var|function|return|import|export|from|class|if|else|for|while|async|await|try|catch|new|def|print|self|public|private|protected|interface|type)\b)/g
    );

    return tokens.map((token, index) => {
      if (!token) return null;
      let color = '#f4f4f5';
      let fontWeight: 'normal' | 'bold' = 'normal';

      if (token.startsWith('//') || token.startsWith('/*')) {
        color = '#71717a';
      } else if (/^["'`]/.test(token)) {
        color = '#f59e0b';
      } else if (
        /\b(const|let|var|function|return|import|export|from|class|if|else|for|while|async|await|try|catch|new|def|print|self|public|private|protected|interface|type)\b/.test(
          token
        )
      ) {
        color = '#a78bfa';
        fontWeight = 'bold';
      } else if (/[{}()[\],.;]/.test(token)) {
        color = '#06b6d4';
      }

      return (
        <Text
          key={index}
          style={{
            color,
            fontWeight,
          }}
        >
          {token}
        </Text>
      );
    });
  };

  useEffect(() => {
    if (id) {
      const parsedId = Number(id);
      setSnippetId(parsedId);
      loadSnippetData(parsedId);
    }
  }, [id]);

  const loadSnippetData = async (sid: number) => {
    try {
      const snippet = await getSnippetById(sid);
      if (snippet) {
        setTitle(snippet.title);
        // Auto format code on load!
        const formatted = formatCodeOffline(snippet.code, snippet.language);
        setCode(formatted);
        setLanguage(snippet.language);
        setTagsInput(snippet.tags);
        setIsFavorite(snippet.is_favorite === 1);

        const dbAttachments = await getAttachments(sid);
        setAttachments(
          dbAttachments.map((item) => ({
            id: item.id,
            uri: item.file_path,
            name: item.file_name,
            isNew: false,
          }))
        );
      } else {
        showToast('Snippet not found', 'error');
        router.back();
      }
    } catch (e: any) {
      showToast(`Failed to load snippet data: ${e.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showToast('We need camera roll permissions to attach screenshots!', 'error');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const pickedAsset = result.assets[0];
        const fileName = pickedAsset.fileName || `screenshot_${Date.now()}.png`;
        
        // Copy to app sandbox
        const saved = await saveAttachmentFile(pickedAsset.uri, fileName);
        setAttachments((prev) => [
          ...prev,
          { uri: saved.uri, name: saved.name, isNew: true },
        ]);
      }
    } catch (e: any) {
      showToast(`Failed to attach image: ${e.message}`, 'error');
    }
  };

  const handleRemoveAttachment = async (item: LocalAttachment) => {
    Alert.alert(
      'Delete Attachment',
      'Are you sure you want to delete this screenshot attachment?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete locally
              await deleteFile(item.uri);

              // If it exists in DB, delete it
              if (item.id && !item.isNew) {
                await deleteAttachment(item.id);
              }

              // Update UI state
              setAttachments((prev) => prev.filter((a) => a.uri !== item.uri));
            } catch (e: any) {
              showToast(`Failed to delete attachment: ${e.message}`, 'error');
            }
          },
        },
      ]
    );
  };

  const handleSave = async () => {
    if (!snippetId) return;

    if (!title.trim()) {
      showToast('Please enter a snippet title.', 'error');
      return;
    }
    if (!code.trim()) {
      showToast('Please enter some code content.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const cleanTags = tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0)
        .join(',');

      // 1. Update snippet entry
      await updateSnippet(snippetId, title.trim(), code, language, cleanTags, isFavorite);

      // 2. Save any newly added attachments
      const newAttachments = attachments.filter((a) => a.isNew);
      for (const attachment of newAttachments) {
        await addAttachment(snippetId, attachment.name, attachment.uri, 'image');
      }

      showToast('Snippet updated successfully!', 'success');
      router.back();
    } catch (e: any) {
      showToast(`Failed to update snippet: ${e.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: activeColors.background }]}>
        <ActivityIndicator size="large" color="#f97316" />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: activeColors.background }]} edges={['top', 'left', 'right', 'bottom']}>
      {/* Custom Header */}
      <View style={[styles.header, { borderColor: activeColors.backgroundElement }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <ChevronLeft size={24} color={activeColors.text} />
          <Text style={[styles.backText, { color: activeColors.text }]}>Cancel</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: activeColors.text }]}>Edit Snippet</Text>
        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: '#f97316' }]}
          onPress={handleSave}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={styles.saveText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Title Input */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: activeColors.textSecondary }]}>Title</Text>
          <TextInput
            style={[
              styles.input,
              {
                color: activeColors.text,
                backgroundColor: activeColors.backgroundElement,
                borderColor: activeColors.backgroundSelected,
              },
            ]}
            placeholder="e.g. Binary Search implementation"
            placeholderTextColor="#71717a"
            value={title}
            onChangeText={setTitle}
          />
        </View>

        {/* Language Selection */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: activeColors.textSecondary }]}>Language</Text>
          <TouchableOpacity
            style={[
              styles.dropdownTrigger,
              {
                backgroundColor: activeColors.backgroundElement,
                borderColor: activeColors.backgroundSelected,
              },
            ]}
            onPress={() => setShowLanguageModal(!showLanguageModal)}
          >
            <Code size={18} color="#f97316" style={{ marginRight: 8 }} />
            <Text style={[styles.dropdownValue, { color: activeColors.text }]}>{language}</Text>
          </TouchableOpacity>
        </View>

        {/* Language Modal */}
        {showLanguageModal && (
          <View
            style={[
              styles.languageList,
              {
                backgroundColor: activeColors.backgroundElement,
                borderColor: activeColors.backgroundSelected,
              },
            ]}
          >
            {LANGUAGES.map((lang) => (
              <TouchableOpacity
                key={lang}
                style={styles.languageOption}
                onPress={() => {
                  setLanguage(lang);
                  setShowLanguageModal(false);
                  if (code.trim()) {
                    const formatted = formatCodeOffline(code, lang);
                    setCode(formatted);
                  }
                }}
              >
                <Text
                  style={[
                    styles.languageOptionText,
                    {
                      color: language === lang ? '#f97316' : activeColors.text,
                      fontWeight: language === lang ? '700' : '400',
                    },
                  ]}
                >
                  {lang}
                </Text>
                {language === lang && <Check size={16} color="#f97316" />}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Tags Input */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: activeColors.textSecondary }]}>Tags (comma-separated)</Text>
          <View style={styles.tagsInputContainer}>
            <Tag size={16} color="#06b6d4" style={styles.tagIcon} />
            <TextInput
              style={[
                styles.tagsInput,
                {
                  color: activeColors.text,
                  backgroundColor: activeColors.backgroundElement,
                  borderColor: activeColors.backgroundSelected,
                },
              ]}
              placeholder="e.g. sorting, algorithm, helper"
              placeholderTextColor="#71717a"
              value={tagsInput}
              onChangeText={setTagsInput}
            />
          </View>
        </View>

        {/* Code Editor */}
        <View style={styles.inputGroup}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.two }}>
            <Text style={[styles.label, { color: activeColors.textSecondary, marginBottom: 0 }]}>Code Snippet</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                style={[styles.editorUtilityBtn, { backgroundColor: '#27272a' }]}
                onPress={handleFormatCodeOffline}
              >
                <Sparkles size={11} color="#f97316" style={{ marginRight: 4 }} />
                <Text style={styles.editorUtilityBtnText}>Format (Offline)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.editorUtilityBtn, { backgroundColor: '#27272a' }]}
                onPress={handleFormatCodeAI}
                disabled={isFormattingAI}
              >
                {isFormattingAI ? (
                  <ActivityIndicator size="small" color="#f97316" />
                ) : (
                  <>
                    <Sparkles size={11} color="#a78bfa" style={{ marginRight: 4 }} />
                    <Text style={[styles.editorUtilityBtnText, { color: '#a78bfa' }]}>Format (AI)</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.editorUtilityBtn, { backgroundColor: !(isEditing || !code.trim()) ? '#f97316' : '#27272a' }]}
                onPress={() => {
                  if (isEditing || !code.trim()) {
                    setIsEditing(false);
                    if (code.trim()) {
                      const formatted = formatCodeOffline(code, language);
                      setCode(formatted);
                    }
                  } else {
                    startEditing();
                  }
                }}
              >
                <Text style={[styles.editorUtilityBtnText, { color: !(isEditing || !code.trim()) ? '#ffffff' : '#f4f4f5' }]}>
                  {!(isEditing || !code.trim()) ? 'Edit' : 'Preview'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.codeEditorContainer}>
            {!(isEditing || !code.trim()) ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={startEditing}
                style={[styles.codePreviewBox, { backgroundColor: '#18181b', borderColor: activeColors.backgroundSelected }]}
              >
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: Spacing.three }} horizontal>
                  <Text style={{ fontFamily: Fonts?.mono || 'monospace', fontSize: 13, color: '#f4f4f5', lineHeight: 18 }}>
                    {renderHighlightedCode(code)}
                  </Text>
                </ScrollView>
                <View style={styles.previewEditOverlay}>
                  <Edit size={12} color="#f97316" style={{ marginRight: 4 }} />
                  <Text style={styles.previewEditText}>Tap to edit</Text>
                </View>
              </TouchableOpacity>
            ) : (
              <TextInput
                ref={inputRef}
                style={[
                  styles.codeInput,
                  {
                    color: '#f4f4f5',
                    backgroundColor: '#18181b',
                    borderColor: activeColors.backgroundSelected,
                    fontFamily: Fonts?.mono || 'monospace',
                  },
                ]}
                placeholder="// Write or paste your code snippet here..."
                placeholderTextColor="#71717a"
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                value={code}
                onChangeText={setCode}
                textAlignVertical="top"
                onBlur={() => {
                  setIsEditing(false);
                  if (code.trim()) {
                    const formatted = formatCodeOffline(code, language);
                    setCode(formatted);
                  }
                }}
              />
            )}
          </View>
        </View>

        {/* Attachments Section */}
        <View style={styles.inputGroup}>
          <View style={styles.attachmentHeader}>
            <Text style={[styles.label, { color: activeColors.textSecondary, marginBottom: 0 }]}>
              Attached Screenshots
            </Text>
            <TouchableOpacity style={styles.attachButton} onPress={handlePickImage}>
              <ImageIcon size={16} color="#f97316" style={{ marginRight: 4 }} />
              <Plus size={12} color="#f97316" />
            </TouchableOpacity>
          </View>

          {attachments.length === 0 ? (
            <Text style={styles.noAttachmentsText}>No screenshots attached.</Text>
          ) : (
            <FlatList
              data={attachments}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.uri}
              contentContainerStyle={styles.attachmentList}
              renderItem={({ item }) => (
                <View style={styles.attachmentCard}>
                  <Image source={{ uri: item.uri }} style={styles.attachmentImage} />
                  <TouchableOpacity
                    style={styles.deleteAttachmentButton}
                    onPress={() => handleRemoveAttachment(item)}
                  >
                    <Trash2 size={14} color="#ffffff" />
                  </TouchableOpacity>
                </View>
              )}
            />
          )}
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    borderBottomWidth: 1,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backText: {
    fontSize: 15,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  saveButton: {
    height: 34,
    paddingHorizontal: Spacing.four,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
    paddingBottom: Spacing.six,
  },
  inputGroup: {
    marginBottom: Spacing.four,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: Spacing.one,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: Spacing.three,
  },
  dropdownValue: {
    fontSize: 15,
  },
  languageList: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: Spacing.one,
    marginBottom: Spacing.four,
    maxHeight: 200,
    overflow: 'scroll',
  },
  languageOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  languageOptionText: {
    fontSize: 15,
  },
  tagsInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tagIcon: {
    position: 'absolute',
    left: Spacing.three,
    zIndex: 1,
  },
  tagsInput: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingLeft: 40,
    paddingRight: Spacing.three,
    fontSize: 15,
  },
  codeEditorContainer: {
    borderRadius: 8,
    overflow: 'hidden',
  },
  codeInput: {
    height: 240,
    padding: Spacing.three,
    fontSize: 14,
    borderWidth: 1,
    borderRadius: 8,
  },
  editorUtilityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  editorUtilityBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#f97316',
  },
  codePreviewBox: {
    height: 240,
    borderWidth: 1,
    borderRadius: 8,
  },
  previewEditOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.3)',
  },
  previewEditText: {
    color: '#f97316',
    fontSize: 10,
    fontWeight: '700',
  },
  attachmentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  attachButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#f97316',
  },
  noAttachmentsText: {
    color: '#71717a',
    fontSize: 13,
    fontStyle: 'italic',
    paddingVertical: Spacing.two,
  },
  attachmentList: {
    paddingVertical: Spacing.one,
  },
  attachmentCard: {
    width: 80,
    height: 100,
    borderRadius: 6,
    marginRight: Spacing.two,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  attachmentImage: {
    width: '100%',
    height: '100%',
  },
  deleteAttachmentButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.8)',
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
