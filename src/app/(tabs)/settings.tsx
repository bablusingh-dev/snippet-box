import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Switch,
  ActivityIndicator,
  useColorScheme,
} from 'react-native';
import { useToast } from '@/components/toast';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Key,
  Cpu,
  Trash2,
  Download,
  Eye,
  EyeOff,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react-native';
import { getApiKey, saveApiKey, deleteApiKey, getSelectedModel, saveSelectedModel } from '@/utils/ai';
import { preloadTemplates } from '@/utils/fs';
import { createSnippet, getSnippets } from '@/utils/db';
import { Colors, Spacing } from '@/constants/theme';

export default function SettingsScreen() {
  const systemScheme = useColorScheme();
  const activeColors = Colors[systemScheme === 'dark' ? 'dark' : 'light'];
  const { showToast } = useToast();

  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isKeySaved, setIsKeySaved] = useState(false);
  const [selectedModel, setSelectedModel] = useState('gemini-2.5-flash');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      const storedKey = await getApiKey();
      if (storedKey) {
        setApiKey(storedKey);
        setIsKeySaved(true);
      }
      const model = await getSelectedModel();
      setSelectedModel(model);
    }
    loadSettings();
  }, []);

  const handleSaveApiKey = async () => {
    if (!apiKey.trim()) {
      showToast('Please enter a valid API Key', 'error');
      return;
    }
    setIsLoading(true);
    try {
      await saveApiKey(apiKey.trim());
      setIsKeySaved(true);
      showToast('Gemini API Key saved securely!', 'success');
    } catch (e) {
      showToast('Failed to save API Key.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteApiKey = async () => {
    Alert.alert(
      'Remove API Key',
      'Are you sure you want to remove your API Key from secure storage?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await deleteApiKey();
            setApiKey('');
            setIsKeySaved(false);
            showToast('API Key deleted from secure storage.', 'success');
          },
        },
      ]
    );
  };

  const handleModelChange = async (model: string) => {
    setSelectedModel(model);
    await saveSelectedModel(model);
  };

  const handlePreloadTemplates = async () => {
    setIsLoading(true);
    try {
      // 1. Preload files to filesystem templates directory
      await preloadTemplates();

      // 2. Preload snippets to SQLite
      const existing = await getSnippets();
      if (existing.length === 0) {
        await createSnippet(
          'useDebounce React Hook',
          `import { useState, useEffect } from 'react';\n\nexport function useDebounce<T>(value: T, delay: number): T {\n  const [debouncedValue, setDebouncedValue] = useState<T>(value);\n\n  useEffect(() => {\n    const handler = setTimeout(() => {\n      setDebouncedValue(value);\n    }, delay);\n\n    return () => {\n      clearTimeout(handler);\n    };\n  }, [value, delay]);\n\n  return debouncedValue;\n}`,
          'TypeScript',
          'react,hooks,performance',
          true
        );

        await createSnippet(
          'Flexbox Center CSS',
          `.center-container {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  height: 100%;\n  width: 100%;\n}`,
          'CSS',
          'flexbox,layout,centering',
          false
        );

        await createSnippet(
          'Fetch API Wrapper',
          `async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {\n  const response = await fetch(url, options);\n  if (!response.ok) {\n    throw new Error(\`HTTP error! status: \${response.status}\`);\n  }\n  return await response.json() as T;\n}`,
          'JavaScript',
          'network,async,typescript',
          true
        );
      }
      showToast('Standard templates and snippets preloaded!', 'success');
    } catch (e: any) {
      showToast(`Failed to preload templates: ${e.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleWipeDatabase = async () => {
    Alert.alert(
      'Wipe App Data',
      'This will delete ALL local snippets, favorites, and attachments. This cannot be undone. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Wipe Everything',
          style: 'destructive',
          onPress: async () => {
            setIsLoading(true);
            try {
              // Open database and run DROP/DELETE queries
              const { getDatabase } = require('@/utils/db');
              const db = await getDatabase();
              await db.execAsync('DELETE FROM snippets;');
              await db.execAsync('DELETE FROM snippet_attachments;');
              
              // Clear FileSystem documents
              const FileSystem = require('expo-file-system/legacy');
              const { APP_DIRECTORIES } = require('@/utils/fs');
              for (const dirPath of Object.values(APP_DIRECTORIES)) {
                const info = await FileSystem.getInfoAsync(dirPath);
                if (info.exists) {
                  await FileSystem.deleteAsync(dirPath, { idempotent: true });
                }
              }
              // Recreate dirs
              const { ensureDirectoriesExist } = require('@/utils/fs');
              await ensureDirectoriesExist();

              showToast('All application data has been reset.', 'success');
            } catch (e: any) {
              showToast(`Wipe failed: ${e.message}`, 'error');
            } finally {
              setIsLoading(false);
            }
          },
        },
      ]
    );
  };

  const models = [
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Recommended)' },
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (High Quality)' },
    { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: activeColors.background }]} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, { color: activeColors.text }]}>Settings</Text>
        <Text style={[styles.subtitle, { color: activeColors.textSecondary }]}>
          Configure offline storage, secure key vaults, and AI assistants.
        </Text>

        {/* Section 1: AI API Configuration */}
        <View style={[styles.section, { borderColor: activeColors.backgroundElement }]}>
          <View style={styles.sectionHeader}>
            <Key size={20} color="#f97316" style={styles.headerIcon} />
            <Text style={[styles.sectionTitle, { color: activeColors.text }]}>Gemini AI Integration</Text>
          </View>

          <Text style={[styles.label, { color: activeColors.textSecondary }]}>Gemini API Key</Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={[
                styles.input,
                {
                  color: activeColors.text,
                  backgroundColor: activeColors.backgroundElement,
                  borderColor: activeColors.backgroundSelected,
                },
              ]}
              placeholder="AIzaSy..."
              placeholderTextColor="#71717a"
              secureTextEntry={!showKey}
              value={apiKey}
              onChangeText={(text) => {
                setApiKey(text);
                setIsKeySaved(false);
              }}
            />
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setShowKey(!showKey)}
            >
              {showKey ? (
                <EyeOff size={20} color={activeColors.textSecondary} />
              ) : (
                <Eye size={20} color={activeColors.textSecondary} />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: '#f97316' }]}
              onPress={handleSaveApiKey}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Text style={styles.buttonText}>Save Key</Text>
                  {isKeySaved && <CheckCircle size={16} color="#ffffff" style={{ marginLeft: 4 }} />}
                </>
              )}
            </TouchableOpacity>

            {isKeySaved && (
              <TouchableOpacity
                style={[styles.dangerButtonOutline, { borderColor: '#ef4444' }]}
                onPress={handleDeleteApiKey}
              >
                <Text style={[styles.dangerButtonOutlineText, { color: '#ef4444' }]}>Delete Key</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.infoText}>
            Your API key is saved locally in a secure keychain module (SecureStore) and is never transmitted to external servers except directly to Google's Gemini API endpoints.
          </Text>
        </View>

        {/* Section 2: Model Configuration */}
        <View style={[styles.section, { borderColor: activeColors.backgroundElement }]}>
          <View style={styles.sectionHeader}>
            <Cpu size={20} color="#06b6d4" style={styles.headerIcon} />
            <Text style={[styles.sectionTitle, { color: activeColors.text }]}>AI Model Selection</Text>
          </View>

          <Text style={[styles.label, { color: activeColors.textSecondary }]}>Active Model</Text>
          <View style={styles.modelList}>
            {models.map((model) => {
              const isSelected = selectedModel === model.id;
              return (
                <TouchableOpacity
                  key={model.id}
                  style={[
                    styles.modelOption,
                    {
                      backgroundColor: isSelected
                        ? activeColors.backgroundSelected
                        : activeColors.backgroundElement,
                      borderColor: isSelected ? '#06b6d4' : 'transparent',
                    },
                  ]}
                  onPress={() => handleModelChange(model.id)}
                >
                  <View
                    style={[
                      styles.radioCircle,
                      { borderColor: isSelected ? '#06b6d4' : activeColors.textSecondary },
                    ]}
                  >
                    {isSelected && <View style={[styles.radioDot, { backgroundColor: '#06b6d4' }]} />}
                  </View>
                  <Text
                    style={[
                      styles.modelOptionText,
                      {
                        color: isSelected ? activeColors.text : activeColors.textSecondary,
                        fontWeight: isSelected ? '600' : '400',
                      },
                    ]}
                  >
                    {model.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Section 3: Utility / Data Operations */}
        <View style={[styles.section, { borderColor: activeColors.backgroundElement }]}>
          <View style={styles.sectionHeader}>
            <AlertTriangle size={20} color="#f59e0b" style={styles.headerIcon} />
            <Text style={[styles.sectionTitle, { color: activeColors.text }]}>Data Operations</Text>
          </View>

          <View style={styles.operationRow}>
            <View style={{ flex: 1, marginRight: Spacing.two }}>
              <Text style={[styles.opLabel, { color: activeColors.text }]}>Preload Boilerplates</Text>
              <Text style={[styles.opSub, { color: activeColors.textSecondary }]}>
                Load sample React Hooks, CSS models, and config files into local storage.
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#0284c7' }]}
              onPress={handlePreloadTemplates}
              disabled={isLoading}
            >
              <Download size={18} color="#ffffff" style={{ marginRight: 4 }} />
              <Text style={styles.buttonText}>Load</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.divider, { backgroundColor: activeColors.backgroundElement }]} />

          <View style={styles.operationRow}>
            <View style={{ flex: 1, marginRight: Spacing.two }}>
              <Text style={[styles.opLabel, { color: '#ef4444' }]}>Clear All App Data</Text>
              <Text style={[styles.opSub, { color: activeColors.textSecondary }]}>
                Permanently delete all SQLite database snippets, folder structures, and keys.
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#ef4444' }]}
              onPress={handleWipeDatabase}
              disabled={isLoading}
            >
              <Trash2 size={18} color="#ffffff" style={{ marginRight: 4 }} />
              <Text style={styles.buttonText}>Reset</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.five,
    paddingBottom: Spacing.six,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: Spacing.one,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: Spacing.four,
  },
  section: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    marginBottom: Spacing.four,
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.three,
  },
  headerIcon: {
    marginRight: Spacing.two,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: Spacing.two,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.three,
  },
  input: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  eyeButton: {
    position: 'absolute',
    right: Spacing.three,
    height: '100%',
    justifyContent: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  primaryButton: {
    flexDirection: 'row',
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  dangerButtonOutline: {
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  dangerButtonOutlineText: {
    fontWeight: '600',
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
  infoText: {
    fontSize: 11,
    color: '#71717a',
    lineHeight: 16,
    marginTop: Spacing.one,
  },
  modelList: {
    gap: Spacing.two,
  },
  modelOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.three,
    borderRadius: 8,
    borderWidth: 1,
  },
  radioCircle: {
    height: 18,
    width: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.three,
  },
  radioDot: {
    height: 8,
    width: 8,
    borderRadius: 4,
  },
  modelOptionText: {
    fontSize: 14,
  },
  operationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
  },
  opLabel: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  opSub: {
    fontSize: 12,
    lineHeight: 16,
  },
  actionButton: {
    flexDirection: 'row',
    height: 38,
    paddingHorizontal: Spacing.three,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    marginVertical: Spacing.two,
  },
});
