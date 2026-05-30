import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
  Clipboard,
  useColorScheme,
  Dimensions,
} from 'react-native';
import { useToast } from '@/components/toast';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  ChevronLeft,
  Edit,
  Trash2,
  Star,
  Copy,
  Share2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  FileText,
  FileCode,
  Braces,
  Check,
} from 'lucide-react-native';
import { getSnippetById, toggleSnippetFavorite, deleteSnippet, getAttachments, Snippet, SnippetAttachment, updateSnippet } from '@/utils/db';
import { exportSnippetFile, shareFile } from '@/utils/fs';
import { generateCodeExplanation, AIRequestType } from '@/utils/ai';
import { formatCodeOffline } from '@/utils/format';
import { Colors, Spacing, Fonts } from '@/constants/theme';

const { width } = Dimensions.get('window');

export default function SnippetDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { showToast } = useToast();
  const systemScheme = useColorScheme();
  const activeColors = Colors[systemScheme === 'dark' ? 'dark' : 'light'];

  const [snippet, setSnippet] = useState<Snippet | null>(null);
  const [attachments, setAttachments] = useState<SnippetAttachment[]>([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [copied, setCopied] = useState(false);
  
  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [isAiLoading, setIsAiLoading] = useState(false);
  
  // Export & AI panel toggles
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  
  // AI results
  const [aiResultType, setAiResultType] = useState<AIRequestType>('explain');
  const [aiResponse, setAiResponse] = useState('');

  // Auto-reload data when screen gains focus or route params change
  useEffect(() => {
    if (id) {
      loadDetails(Number(id));
    }
  }, [id]);

  const loadDetails = async (sid: number) => {
    try {
      const data = await getSnippetById(sid);
      if (data) {
        setSnippet(data);
        setIsFavorite(data.is_favorite === 1);
        const attachs = await getAttachments(sid);
        setAttachments(attachs);
      } else {
        showToast('Snippet not found', 'error');
        router.back();
      }
    } catch (e: any) {
      showToast(`Failed to load details: ${e.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (!snippet) return;
    try {
      const newStatus = await toggleSnippetFavorite(snippet.id, isFavorite);
      setIsFavorite(newStatus);
    } catch (e) {
      showToast('Failed to update favorite status.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!snippet) return;
    Alert.alert(
      'Delete Snippet',
      'Are you sure you want to permanently delete this code snippet and its attachments?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete attached files from filesystem
              const { deleteFile } = require('@/utils/fs');
              for (const attach of attachments) {
                await deleteFile(attach.file_path);
              }
              // Delete from DB
              await deleteSnippet(snippet.id);
              showToast('Snippet deleted successfully.', 'success');
              router.replace('/' as any);
            } catch (e: any) {
              showToast(`Delete failed: ${e.message}`, 'error');
            }
          },
        },
      ]
    );
  };

  const handleCopyToClipboard = () => {
    if (!snippet) return;
    Clipboard.setString(snippet.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFormatSnippetCode = async () => {
    if (!snippet) return;
    
    // First try offline format
    let formatted = formatCodeOffline(snippet.code, snippet.language);
    
    if (formatted === snippet.code) {
      // Offer Gemini AI formatting if offline didn't change it
      Alert.alert(
        'Format Code',
        'Offline formatter did not find any changes. Would you like to use Gemini AI to format this code snippet?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Format with AI',
            onPress: async () => {
              setIsLoading(true);
              try {
                const response = await generateCodeExplanation(snippet.code, snippet.language, 'format');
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
                  
                  await updateSnippet(snippet.id, snippet.title, cleanedCode, snippet.language, snippet.tags, snippet.is_favorite === 1);
                  setSnippet({ ...snippet, code: cleanedCode });
                  showToast('Snippet formatted with Gemini AI!', 'success');
                } else {
                  showToast(response.error || 'AI Formatting Failed', 'error');
                }
              } catch (err: any) {
                showToast(`AI format failed: ${err.message}`, 'error');
              } finally {
                setIsLoading(false);
              }
            }
          }
        ]
      );
    } else {
      // Save offline format
      try {
        await updateSnippet(snippet.id, snippet.title, formatted, snippet.language, snippet.tags, snippet.is_favorite === 1);
        setSnippet({ ...snippet, code: formatted });
        showToast('Snippet formatted offline!', 'success');
      } catch (err: any) {
        showToast(`Formatting failed: ${err.message}`, 'error');
      }
    }
  };

  const handleExport = async (format: 'txt' | 'js' | 'json') => {
    if (!snippet) return;
    try {
      setShowExportMenu(false);
      const exportedFile = await exportSnippetFile(snippet.title, snippet.code, snippet.language, format);
      
      Alert.alert(
        'Export Successful',
        `File saved to local storage:\n${exportedFile.name}\n\nWould you like to share this file?`,
        [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Share',
            onPress: async () => {
              await shareFile(exportedFile.uri);
            },
          },
        ]
      );
    } catch (e: any) {
      showToast(`Export failed: ${e.message}`, 'error');
    }
  };

  const handleTriggerAI = async (type: AIRequestType) => {
    if (!snippet) return;
    setAiResultType(type);
    setAiResponse('');
    setIsAiLoading(true);
    setShowAiPanel(true);

    try {
      const response = await generateCodeExplanation(snippet.code, snippet.language, type);
      if (response.success) {
        setAiResponse(response.text);
      } else {
        setAiResponse(`Failed to generate explanation:\n${response.error}`);
      }
    } catch (e: any) {
      setAiResponse(`Error generating explanation:\n${e.message}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  // Custom regex-based code syntax highlighting for high-end UI/UX aesthetics
  const renderHighlightedCode = (rawCode: string) => {
    const tokens = rawCode.split(
      /(\s+)|([{}()[\],.;])|(".*?"|'.*?'|`.*?`)|(\/\/.*|\/\*[\s\S]*?\*\/)|(\b(?:const|let|var|function|return|import|export|from|class|if|else|for|while|async|await|try|catch|new|def|print|self|public|private|protected|interface|type)\b)/g
    );

    return tokens.map((token, index) => {
      if (!token) return null;
      let color = '#f4f4f5'; // light text
      let fontWeight: 'normal' | 'bold' = 'normal';

      if (token.startsWith('//') || token.startsWith('/*')) {
        color = '#71717a'; // comment - gray
      } else if (/^["'`]/.test(token)) {
        color = '#f59e0b'; // string - amber/yellow
      } else if (
        /\b(const|let|var|function|return|import|export|from|class|if|else|for|while|async|await|try|catch|new|def|print|self|public|private|protected|interface|type)\b/.test(
          token
        )
      ) {
        color = '#a78bfa'; // keyword - soft violet
        fontWeight = 'bold';
      } else if (/[{}()[\],.;]/.test(token)) {
        color = '#06b6d4'; // symbol - cyan
      }

      return (
        <Text
          key={index}
          style={{
            color,
            fontWeight,
            fontFamily: Fonts?.mono || 'monospace',
            fontSize: 13,
          }}
        >
          {token}
        </Text>
      );
    });
  };

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: activeColors.background }]}>
        <ActivityIndicator size="large" color="#f97316" />
      </View>
    );
  }

  if (!snippet) return null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: activeColors.background }]} edges={['top', 'left', 'right', 'bottom']}>
      {/* Header */}
      <View style={[styles.header, { borderColor: activeColors.backgroundElement }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/' as any)}>
          <ChevronLeft size={24} color={activeColors.text} />
        </TouchableOpacity>

        <Text style={[styles.headerTitle, { color: activeColors.text }]} numberOfLines={1}>
          {snippet.title}
        </Text>

        <View style={styles.actionIcons}>
          <TouchableOpacity onPress={handleToggleFavorite} style={styles.iconButton}>
            <Star
              size={22}
              color={isFavorite ? '#eab308' : activeColors.text}
              fill={isFavorite ? '#eab308' : 'transparent'}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push(`/snippet/edit/${snippet.id}` as any)}
            style={styles.iconButton}
          >
            <Edit size={20} color={activeColors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleDelete} style={styles.iconButton}>
            <Trash2 size={20} color="#ef4444" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Language & Date info */}
        <View style={styles.metaRow}>
          <View style={[styles.langBadge, { backgroundColor: '#f97316' }]}>
            <Text style={styles.langText}>{snippet.language}</Text>
          </View>
          <Text style={[styles.dateText, { color: activeColors.textSecondary }]}>
            Updated: {new Date(snippet.updated_at).toLocaleDateString()}
          </Text>
        </View>

        {/* Code Content Editor Card */}
        <View style={styles.codeCard}>
          <View style={styles.codeHeader}>
            <Text style={styles.codeHeaderText}>Source Code</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity style={styles.codeHeaderBtn} onPress={handleFormatSnippetCode}>
                <Sparkles size={12} color="#f97316" style={{ marginRight: 4 }} />
                <Text style={styles.codeHeaderBtnText}>Format</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.copyButton} onPress={handleCopyToClipboard}>
                {copied ? (
                  <View style={styles.copiedRow}>
                    <Check size={14} color="#10b981" style={{ marginRight: 4 }} />
                    <Text style={styles.copiedText}>Copied</Text>
                  </View>
                ) : (
                  <View style={styles.copiedRow}>
                    <Copy size={14} color="#a1a1aa" style={{ marginRight: 4 }} />
                    <Text style={styles.copyText}>Copy</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.codeScroll}>
            <Text style={styles.codeTextContainer}>
              {renderHighlightedCode(snippet.code)}
            </Text>
          </ScrollView>
        </View>

        {/* Tags */}
        {snippet.tags.length > 0 && (
          <View style={styles.tagsContainer}>
            {snippet.tags.split(',').map((tag) => (
              <View key={tag} style={[styles.tagPill, { backgroundColor: activeColors.backgroundElement }]}>
                <Text style={[styles.tagText, { color: activeColors.textSecondary }]}>#{tag}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Attachments Section */}
        {attachments.length > 0 && (
          <View style={styles.sectionContainer}>
            <Text style={[styles.sectionTitle, { color: activeColors.text }]}>Screenshots</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.attachScroll}>
              {attachments.map((attach) => (
                <TouchableOpacity
                  key={attach.id}
                  style={styles.attachCard}
                  onPress={() => showToast(`Screenshot: ${attach.file_name}`, 'info')}
                >
                  <Image source={{ uri: attach.file_path }} style={styles.attachImage} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Action Controls Section */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.exportToggleBtn, { backgroundColor: activeColors.backgroundElement }]}
            onPress={() => setShowExportMenu(!showExportMenu)}
          >
            <Share2 size={16} color={activeColors.text} style={{ marginRight: 6 }} />
            <Text style={[styles.exportToggleText, { color: activeColors.text }]}>Export & Share</Text>
            {showExportMenu ? <ChevronUp size={16} color={activeColors.text} /> : <ChevronDown size={16} color={activeColors.text} />}
          </TouchableOpacity>
        </View>

        {/* Export Modal Menu */}
        {showExportMenu && (
          <View style={[styles.exportMenu, { backgroundColor: activeColors.backgroundElement, borderColor: activeColors.backgroundSelected }]}>
            <TouchableOpacity style={styles.exportItem} onPress={() => handleExport('txt')}>
              <FileText size={18} color="#71717a" style={{ marginRight: 10 }} />
              <Text style={[styles.exportItemText, { color: activeColors.text }]}>Export as text (.txt)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.exportItem} onPress={() => handleExport('js')}>
              <FileCode size={18} color="#f97316" style={{ marginRight: 10 }} />
              <Text style={[styles.exportItemText, { color: activeColors.text }]}>Export as javascript (.js)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.exportItem} onPress={() => handleExport('json')}>
              <Braces size={18} color="#06b6d4" style={{ marginRight: 10 }} />
              <Text style={[styles.exportItemText, { color: activeColors.text }]}>Export as json metadata (.json)</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* AI Explainer Panel Section */}
        <View style={[styles.aiContainer, { borderColor: activeColors.backgroundElement }]}>
          <View style={styles.aiHeader}>
            <Sparkles size={18} color="#06b6d4" style={{ marginRight: 6 }} />
            <Text style={[styles.aiHeaderText, { color: activeColors.text }]}>Gemini AI Code Assistant</Text>
          </View>

          <View style={styles.aiOptionButtons}>
            <TouchableOpacity
              style={[styles.aiBtn, { backgroundColor: '#f97316' }]}
              onPress={() => handleTriggerAI('explain')}
              disabled={isAiLoading}
            >
              <Text style={styles.aiBtnText}>Explain</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.aiBtn, { backgroundColor: '#06b6d4' }]}
              onPress={() => handleTriggerAI('summarize')}
              disabled={isAiLoading}
            >
              <Text style={styles.aiBtnText}>Summarize</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.aiBtn, { backgroundColor: '#10b981' }]}
              onPress={() => handleTriggerAI('improve')}
              disabled={isAiLoading}
            >
              <Text style={styles.aiBtnText}>Improve</Text>
            </TouchableOpacity>
          </View>

          {/* AI Response Display */}
          {showAiPanel && (
            <View style={[styles.aiResponseBox, { backgroundColor: activeColors.backgroundElement }]}>
              {isAiLoading ? (
                <View style={styles.aiLoader}>
                  <ActivityIndicator size="small" color="#06b6d4" />
                  <Text style={[styles.aiLoadingText, { color: activeColors.textSecondary }]}>
                    Querying Gemini AI...
                  </Text>
                </View>
              ) : (
                <ScrollView style={styles.aiTextScroll} nestedScrollEnabled>
                  <Text style={[styles.aiResponseTitle, { color: '#06b6d4' }]}>
                    {aiResultType === 'explain'
                      ? 'Detailed Explanation'
                      : aiResultType === 'summarize'
                      ? 'Summary'
                      : 'Optimization Suggestions'}
                  </Text>
                  <Text style={[styles.aiResponseText, { color: activeColors.text }]}>{aiResponse}</Text>
                </ScrollView>
              )}
            </View>
          )}
        </View>
      </ScrollView>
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
    padding: 4,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: Spacing.two,
  },
  actionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  iconButton: {
    padding: 4,
  },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
    paddingBottom: Spacing.six,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  langBadge: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 6,
    borderRadius: 14,
  },
  langText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  dateText: {
    fontSize: 12,
  },
  codeCard: {
    backgroundColor: '#18181b',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#27272a',
    overflow: 'hidden',
    marginBottom: Spacing.three,
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#09090b',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
    borderColor: '#27272a',
  },
  codeHeaderText: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '600',
  },
  copyButton: {
    paddingVertical: 2,
  },
  copiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  copyText: {
    color: '#a1a1aa',
    fontSize: 12,
  },
  copiedText: {
    color: '#10b981',
    fontSize: 12,
    fontWeight: '600',
  },
  codeScroll: {
    padding: Spacing.three,
  },
  codeTextContainer: {
    paddingRight: Spacing.four,
    color: '#f4f4f5',
    lineHeight: 18,
  },
  codeHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: '#27272a',
    marginRight: Spacing.three,
  },
  codeHeaderBtnText: {
    color: '#f97316',
    fontSize: 11,
    fontWeight: '700',
  },
  codeContainer: {
    paddingRight: Spacing.four,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  tagPill: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 12,
  },
  sectionContainer: {
    marginBottom: Spacing.four,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: Spacing.two,
  },
  attachScroll: {
    paddingVertical: 4,
  },
  attachCard: {
    width: 100,
    height: 120,
    borderRadius: 6,
    marginRight: Spacing.two,
    borderWidth: 1,
    borderColor: '#3f3f46',
    overflow: 'hidden',
  },
  attachImage: {
    width: '100%',
    height: '100%',
  },
  buttonRow: {
    marginBottom: Spacing.two,
  },
  exportToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  exportToggleText: {
    fontSize: 14,
    fontWeight: '600',
    marginRight: 6,
  },
  exportMenu: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 4,
    marginBottom: Spacing.four,
  },
  exportItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  exportItemText: {
    fontSize: 14,
  },
  aiContainer: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    backgroundColor: 'rgba(6, 182, 212, 0.02)',
    marginTop: Spacing.two,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.three,
  },
  aiHeaderText: {
    fontSize: 15,
    fontWeight: '700',
  },
  aiOptionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  aiBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  aiResponseBox: {
    borderRadius: 8,
    padding: Spacing.three,
    maxHeight: 250,
  },
  aiLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.four,
  },
  aiLoadingText: {
    marginLeft: Spacing.two,
    fontSize: 13,
  },
  aiTextScroll: {
    flexGrow: 1,
  },
  aiResponseTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: Spacing.two,
  },
  aiResponseText: {
    fontSize: 13,
    lineHeight: 18,
  },
});
