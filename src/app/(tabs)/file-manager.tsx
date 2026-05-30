import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  Modal,
  useColorScheme,
  Dimensions,
} from 'react-native';
import { useToast } from '@/components/toast';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');
import {
  Folder,
  File,
  ChevronRight,
  ArrowLeft,
  Trash2,
  Share2,
  Copy,
  Move,
  Eye,
  FileText,
  HardDrive,
  X,
} from 'lucide-react-native';
import {
  listDirectory,
  deleteFile,
  copyFile,
  moveFile,
  shareFile,
  readFileContent,
  APP_DIRECTORIES,
  FileItem,
  ensureDirectoriesExist,
} from '@/utils/fs';
import { Colors, Spacing, Fonts, BottomTabInset } from '@/constants/theme';

export default function FileManagerScreen() {
  const systemScheme = useColorScheme();
  const activeColors = Colors[systemScheme === 'dark' ? 'dark' : 'light'];
  const { showToast } = useToast();

  // Navigation states
  const [currentFolder, setCurrentFolder] = useState<{ name: string; uri: string } | null>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // File Preview Modal states
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [previewTextContent, setPreviewTextContent] = useState('');
  const [isTextLoading, setIsTextLoading] = useState(false);

  // Copy/Move Modal states
  const [operationFile, setOperationFile] = useState<FileItem | null>(null);
  const [operationType, setOperationType] = useState<'copy' | 'move' | null>(null);
  const [showOpModal, setShowOpModal] = useState(false);

  useEffect(() => {
    ensureDirectoriesExist();
    if (currentFolder) {
      loadFiles(currentFolder.uri);
    }
  }, [currentFolder]);

  const loadFiles = async (dirUri: string) => {
    setIsLoading(true);
    try {
      const list = await listDirectory(dirUri);
      setFiles(list);
    } catch (e: any) {
      showToast(`Failed to read directory: ${e.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenFolder = (name: string, uri: string) => {
    setCurrentFolder({ name, uri });
  };

  const handleGoBack = () => {
    setCurrentFolder(null);
    setFiles([]);
  };

  const handleDeleteFile = (item: FileItem) => {
    Alert.alert(
      'Delete File',
      `Are you sure you want to permanently delete "${item.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteFile(item.uri);
              if (currentFolder) {
                loadFiles(currentFolder.uri);
              }
            } catch (e: any) {
              showToast(`Failed to delete file: ${e.message}`, 'error');
            }
          },
        },
      ]
    );
  };

  const handleShareFile = async (item: FileItem) => {
    try {
      // Determine simple mime types for exports
      let mimeType = 'text/plain';
      if (item.name.endsWith('.json')) mimeType = 'application/json';
      if (item.name.endsWith('.js')) mimeType = 'application/javascript';
      if (item.name.endsWith('.png') || item.name.endsWith('.jpg')) mimeType = 'image/png';
      
      await shareFile(item.uri, mimeType);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handlePreviewFile = async (item: FileItem) => {
    setPreviewFile(item);
    setPreviewTextContent('');
    
    const isImage = item.name.endsWith('.png') || item.name.endsWith('.jpg') || item.name.endsWith('.jpeg');
    if (!isImage) {
      setIsTextLoading(true);
      try {
        const text = await readFileContent(item.uri);
        setPreviewTextContent(text);
      } catch (e) {
        setPreviewTextContent('Unable to read file content.');
      } finally {
        setIsTextLoading(false);
      }
    }
  };

  const handleStartOp = (item: FileItem, type: 'copy' | 'move') => {
    setOperationFile(item);
    setOperationType(type);
    setShowOpModal(true);
  };

  const handleExecuteOp = async (destFolderKey: keyof typeof APP_DIRECTORIES) => {
    if (!operationFile || !operationType) return;
    
    const destDir = APP_DIRECTORIES[destFolderKey];
    const destUri = `${destDir}${operationFile.name}`;

    try {
      if (operationType === 'copy') {
        await copyFile(operationFile.uri, destUri);
        showToast(`Copied "${operationFile.name}" to ${destFolderKey}`, 'success');
      } else {
        await moveFile(operationFile.uri, destUri);
        showToast(`Moved "${operationFile.name}" to ${destFolderKey}`, 'success');
      }
      
      setShowOpModal(false);
      setOperationFile(null);
      setOperationType(null);
      
      // Reload current folder contents
      if (currentFolder) {
        loadFiles(currentFolder.uri);
      }
    } catch (e: any) {
      showToast(e.message || 'Operation Failed', 'error');
    }
  };

  const formatBytes = (bytes?: number) => {
    if (bytes === undefined) return '';
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = 2;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const renderFileRow = ({ item }: { item: FileItem }) => {
    const isImage = item.name.endsWith('.png') || item.name.endsWith('.jpg') || item.name.endsWith('.jpeg');
    
    return (
      <View style={[styles.fileRow, { borderBottomColor: activeColors.backgroundElement }]}>
        <TouchableOpacity
          style={styles.fileMain}
          onPress={() => handlePreviewFile(item)}
        >
          <View style={[styles.iconContainer, { backgroundColor: activeColors.backgroundElement }]}>
            {isImage ? (
              <Image source={{ uri: item.uri }} style={styles.thumbnail} />
            ) : (
              <FileText size={20} color="#f97316" />
            )}
          </View>
          <View style={styles.fileDetails}>
            <Text style={[styles.fileName, { color: activeColors.text }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[styles.fileMeta, { color: activeColors.textSecondary }]}>
              {formatBytes(item.size)} • {item.modificationTime ? new Date(item.modificationTime).toLocaleDateString() : ''}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.fileActions}>
          <TouchableOpacity onPress={() => handleShareFile(item)} style={styles.actionIcon}>
            <Share2 size={16} color={activeColors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleStartOp(item, 'move')} style={styles.actionIcon}>
            <Move size={16} color="#06b6d4" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDeleteFile(item)} style={styles.actionIcon}>
            <Trash2 size={16} color="#ef4444" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // Root Directories browser view
  const renderRootDirectories = () => {
    const folders = [
      { key: 'attachments', label: 'Screenshots / Attachments', desc: 'Saved code screen captures' },
      { key: 'exports', label: 'Exported Code Snippets', desc: 'Text, Javascript, and JSON exports' },
      { key: 'templates', label: 'Resource Templates', desc: 'Preloaded cheat sheets and boilerplate' },
    ];

    return (
      <View style={styles.rootWrapper}>
        <View style={styles.driveHeader}>
          <HardDrive size={32} color="#f97316" style={{ marginRight: Spacing.three }} />
          <View>
            <Text style={[styles.driveTitle, { color: activeColors.text }]}>Local Sandboxed Storage</Text>
            <Text style={[styles.driveDesc, { color: activeColors.textSecondary }]}>
              FileSystem.documentDirectory
            </Text>
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: activeColors.text }]}>Directories</Text>

        {folders.map((folder) => (
          <TouchableOpacity
            key={folder.key}
            style={[
              styles.folderCard,
              {
                backgroundColor: activeColors.backgroundElement,
                borderColor: activeColors.backgroundSelected,
              },
            ]}
            onPress={() => handleOpenFolder(folder.label, APP_DIRECTORIES[folder.key as keyof typeof APP_DIRECTORIES])}
          >
            <View style={styles.folderCardMain}>
              <Folder size={28} color="#f97316" fill="#f97316" style={{ marginRight: Spacing.three }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.folderName, { color: activeColors.text }]}>{folder.label}</Text>
                <Text style={[styles.folderDesc, { color: activeColors.textSecondary }]}>{folder.desc}</Text>
              </View>
            </View>
            <ChevronRight size={20} color={activeColors.textSecondary} />
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: activeColors.background }]} edges={['top', 'left', 'right']}>
      {currentFolder ? (
        // Inner Folder Browser View
        <View style={{ flex: 1 }}>
          <View style={[styles.folderHeader, { borderColor: activeColors.backgroundElement }]}>
            <TouchableOpacity style={styles.backBtn} onPress={handleGoBack}>
              <ArrowLeft size={20} color={activeColors.text} />
              <Text style={[styles.backText, { color: activeColors.text }]}>Storage</Text>
            </TouchableOpacity>
            <Text style={[styles.folderTitleText, { color: activeColors.text }]} numberOfLines={1}>
              {currentFolder.name}
            </Text>
          </View>

          {isLoading ? (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color="#f97316" />
            </View>
          ) : files.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Folder size={48} color="#71717a" style={{ marginBottom: Spacing.two }} />
              <Text style={[styles.emptyText, { color: activeColors.textSecondary }]}>
                This folder is empty.
              </Text>
            </View>
          ) : (
            <FlatList
              data={files}
              keyExtractor={(item) => item.uri}
              renderItem={renderFileRow}
              contentContainerStyle={{ paddingBottom: BottomTabInset + Spacing.four }}
            />
          )}
        </View>
      ) : (
        // Root Explorer View
        renderRootDirectories()
      )}

      {/* File Preview Modal */}
      <Modal
        visible={previewFile !== null}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setPreviewFile(null)}
      >
        {previewFile && (
          <SafeAreaView style={[styles.modalContainer, { backgroundColor: activeColors.background }]}>
            <View style={[styles.modalHeader, { borderColor: activeColors.backgroundElement }]}>
              <Text style={[styles.modalTitle, { color: activeColors.text }]} numberOfLines={1}>
                {previewFile.name}
              </Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setPreviewFile(null)}
              >
                <X size={22} color={activeColors.text} />
              </TouchableOpacity>
            </View>

            {previewFile.name.endsWith('.png') ||
            previewFile.name.endsWith('.jpg') ||
            previewFile.name.endsWith('.jpeg') ? (
              // Image Preview
              <View style={styles.imagePreviewContainer}>
                <Image
                  source={{ uri: previewFile.uri }}
                  style={styles.fullImage}
                  resizeMode="contain"
                />
              </View>
            ) : (
              // Text / Code File Preview
              <View style={{ flex: 1 }}>
                {isTextLoading ? (
                  <ActivityIndicator size="large" color="#f97316" style={{ marginTop: 40 }} />
                ) : (
                  <ScrollView contentContainerStyle={styles.textPreviewScroll}>
                    <Text
                      style={[
                        styles.textPreview,
                        {
                          color: '#f4f4f5',
                          backgroundColor: '#18181b',
                          fontFamily: Fonts?.mono || 'monospace',
                        },
                      ]}
                    >
                      {previewTextContent}
                    </Text>
                  </ScrollView>
                )}
              </View>
            )}
          </SafeAreaView>
        )}
      </Modal>

      {/* Copy / Move Modal Selector */}
      <Modal
        visible={showOpModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowOpModal(false)}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={() => setShowOpModal(false)}
        >
          <View
            style={[
              styles.opBox,
              {
                backgroundColor: activeColors.backgroundElement,
                borderColor: activeColors.backgroundSelected,
              },
            ]}
          >
            <Text style={[styles.opBoxTitle, { color: activeColors.text }]}>
              {operationType === 'copy' ? 'Copy File To:' : 'Move File To:'}
            </Text>
            <Text style={[styles.opBoxFile, { color: activeColors.textSecondary }]} numberOfLines={1}>
              {operationFile?.name}
            </Text>

            <TouchableOpacity
              style={[styles.opChoice, { borderBottomColor: activeColors.backgroundSelected }]}
              onPress={() => handleExecuteOp('attachments')}
            >
              <Folder size={18} color="#f97316" style={{ marginRight: 8 }} />
              <Text style={{ color: activeColors.text }}>Attachments</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.opChoice, { borderBottomColor: activeColors.backgroundSelected }]}
              onPress={() => handleExecuteOp('exports')}
            >
              <Folder size={18} color="#f97316" style={{ marginRight: 8 }} />
              <Text style={{ color: activeColors.text }}>Exports</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.opChoice}
              onPress={() => handleExecuteOp('templates')}
            >
              <Folder size={18} color="#f97316" style={{ marginRight: 8 }} />
              <Text style={{ color: activeColors.text }}>Templates</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.opCancel, { backgroundColor: activeColors.backgroundSelected }]}
              onPress={() => setShowOpModal(false)}
            >
              <Text style={{ color: activeColors.text, fontWeight: '700' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  rootWrapper: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  driveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.four,
    marginBottom: Spacing.three,
  },
  driveTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  driveDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: Spacing.three,
  },
  folderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: Spacing.three,
  },
  folderCardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  folderName: {
    fontSize: 15,
    fontWeight: '700',
  },
  folderDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  folderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    borderBottomWidth: 1,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: Spacing.three,
  },
  backText: {
    fontSize: 14,
    marginLeft: 4,
  },
  folderTitleText: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: Spacing.six,
  },
  emptyText: {
    fontSize: 14,
    fontStyle: 'italic',
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderBottomWidth: 1,
  },
  fileMain: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: Spacing.three,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.three,
    overflow: 'hidden',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  fileDetails: {
    flex: 1,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '600',
  },
  fileMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  fileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  actionIcon: {
    padding: 6,
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
    marginRight: Spacing.three,
  },
  modalCloseBtn: {
    padding: 4,
  },
  imagePreviewContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  textPreviewScroll: {
    padding: Spacing.three,
  },
  textPreview: {
    fontSize: 13,
    lineHeight: 18,
    padding: Spacing.three,
    borderRadius: 8,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  opBox: {
    width: width * 0.8,
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.four,
  },
  opBoxTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center',
  },
  opBoxFile: {
    fontSize: 12,
    marginBottom: Spacing.three,
    textAlign: 'center',
  },
  opChoice: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderBottomWidth: 1,
  },
  opCancel: {
    marginTop: Spacing.four,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
