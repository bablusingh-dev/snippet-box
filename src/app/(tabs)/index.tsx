import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  useColorScheme,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Search,
  Plus,
  Star,
  Code,
  FolderOpen,
  X,
  Compass,
} from 'lucide-react-native';
import { getSnippets, toggleSnippetFavorite, Snippet } from '@/utils/db';
import { Colors, Spacing, Fonts, BottomTabInset } from '@/constants/theme';

const LANGUAGES_CATEGORIES = [
  'All',
  'TypeScript',
  'JavaScript',
  'Python',
  'Rust',
  'Go',
  'HTML',
  'CSS',
  'SQL',
  'Shell',
  'Other',
];

export default function HomeScreen() {
  const router = useRouter();
  const systemScheme = useColorScheme();
  const activeColors = Colors[systemScheme === 'dark' ? 'dark' : 'light'];

  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('All');
  const [isLoading, setIsLoading] = useState(true);

  // Statistics
  const [totalCount, setTotalCount] = useState(0);
  const [favCount, setFavCount] = useState(0);

  // Reload data whenever screen is focused
  useFocusEffect(
    React.useCallback(() => {
      loadSnippetsData();
    }, [searchQuery, selectedLanguage])
  );

  const loadSnippetsData = async () => {
    setIsLoading(true);
    try {
      const data = await getSnippets({
        searchQuery: searchQuery ? searchQuery.trim() : undefined,
        languageFilter: selectedLanguage,
      });
      setSnippets(data);
      
      // Load quick counts for stats
      const allData = await getSnippets();
      setTotalCount(allData.length);
      setFavCount(allData.filter(s => s.is_favorite === 1).length);
    } catch (e) {
      console.error('Failed to load snippets:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleFav = async (item: Snippet) => {
    try {
      const isCurrentlyFav = item.is_favorite === 1;
      await toggleSnippetFavorite(item.id, isCurrentlyFav);
      // Fast local update
      setSnippets((prev) =>
        prev.map((s) =>
          s.id === item.id ? { ...s, is_favorite: isCurrentlyFav ? 0 : 1 } : s
        )
      );
      // Reload stats
      const allData = await getSnippets();
      setFavCount(allData.filter(s => s.is_favorite === 1).length);
    } catch (e) {
      console.error('Favorite toggle failed:', e);
    }
  };

  const renderSnippetCard = ({ item }: { item: Snippet }) => {
    const isFav = item.is_favorite === 1;
    // Render first few lines of code as preview
    const previewLines = item.code.split('\n').slice(0, 3).join('\n');

    return (
      <TouchableOpacity
        style={[
          styles.card,
          {
            backgroundColor: activeColors.backgroundElement,
            borderColor: activeColors.backgroundSelected,
          },
        ]}
        onPress={() => router.push(`/snippet/details/${item.id}` as any)}
      >
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: activeColors.text }]} numberOfLines={1}>
            {item.title}
          </Text>
          <TouchableOpacity onPress={() => handleToggleFav(item)} style={styles.favBtn}>
            <Star
              size={18}
              color={isFav ? '#eab308' : activeColors.textSecondary}
              fill={isFav ? '#eab308' : 'transparent'}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.badgeRow}>
          <View style={[styles.langBadge, { backgroundColor: '#f97316' }]}>
            <Text style={styles.langText}>{item.language}</Text>
          </View>
          {item.tags.length > 0 &&
            item.tags.split(',').slice(0, 2).map((tag) => (
              <View key={tag} style={styles.tagBadge}>
                <Text style={[styles.tagText, { color: activeColors.textSecondary }]}>#{tag}</Text>
              </View>
            ))}
        </View>

        <View style={styles.codePreview}>
          <Text
            style={[styles.codePreviewText, { fontFamily: Fonts?.mono || 'monospace' }]}
            numberOfLines={3}
          >
            {previewLines}
          </Text>
        </View>

        <Text style={[styles.cardDate, { color: activeColors.textSecondary }]}>
          {new Date(item.created_at).toLocaleDateString()}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: activeColors.background }]} edges={['top', 'left', 'right']}>
      {/* App Branding */}
      <View style={styles.brandContainer}>
        <View style={styles.brandRow}>
          <Compass size={24} color="#f97316" style={{ marginRight: 6 }} />
          <Text style={[styles.brandText, { color: activeColors.text }]}>SnippetBox</Text>
        </View>
        <Text style={[styles.brandSub, { color: activeColors.textSecondary }]}>
          Your local secure code workspace
        </Text>
      </View>

      {/* Stats Board */}
      <View style={[styles.statsBoard, { backgroundColor: activeColors.backgroundElement, borderColor: activeColors.backgroundSelected }]}>
        <View style={styles.statCell}>
          <Text style={[styles.statNum, { color: '#f97316' }]}>{totalCount}</Text>
          <Text style={[styles.statLabel, { color: activeColors.textSecondary }]}>Total Snippets</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: activeColors.backgroundSelected }]} />
        <View style={styles.statCell}>
          <Text style={[styles.statNum, { color: '#eab308' }]}>{favCount}</Text>
          <Text style={[styles.statLabel, { color: activeColors.textSecondary }]}>Favorites</Text>
        </View>
      </View>

      {/* Search Input */}
      <View style={styles.searchSection}>
        <View style={[styles.searchContainer, { backgroundColor: activeColors.backgroundElement, borderColor: activeColors.backgroundSelected }]}>
          <Search size={18} color="#71717a" style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: activeColors.text }]}
            placeholder="Search title, tags, content..."
            placeholderTextColor="#71717a"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
              <X size={16} color="#71717a" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Language filter pills */}
      <View style={styles.categoriesWrapper}>
        <FlatList
          data={LANGUAGES_CATEGORIES}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.categoriesList}
          renderItem={({ item }) => {
            const isSelected = selectedLanguage === item;
            return (
              <TouchableOpacity
                style={[
                  styles.categoryPill,
                  {
                    backgroundColor: isSelected ? '#f97316' : activeColors.backgroundElement,
                  },
                ]}
                onPress={() => setSelectedLanguage(item)}
              >
                <Text
                  style={[
                    styles.categoryText,
                    {
                      color: isSelected ? '#ffffff' : activeColors.text,
                      fontWeight: isSelected ? '700' : '400',
                    },
                  ]}
                >
                  {item}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Snippets List */}
      {isLoading && snippets.length === 0 ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#f97316" />
        </View>
      ) : snippets.length === 0 ? (
        <View style={styles.emptyContainer}>
          <FolderOpen size={48} color="#71717a" style={{ marginBottom: Spacing.two }} />
          <Text style={[styles.emptyText, { color: activeColors.textSecondary }]}>
            No snippets found.
          </Text>
          <TouchableOpacity
            style={[styles.emptyCreateBtn, { backgroundColor: '#f97316' }]}
            onPress={() => router.push('/snippet/create')}
          >
            <Plus size={16} color="#ffffff" style={{ marginRight: 4 }} />
            <Text style={styles.emptyCreateText}>Create One</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={snippets}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderSnippetCard}
          contentContainerStyle={[styles.listContent, { paddingBottom: BottomTabInset + Spacing.five }]}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB to navigate to creation */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: '#f97316', shadowColor: '#f97316' }]}
        onPress={() => router.push('/snippet/create')}
      >
        <Plus size={24} color="#ffffff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  brandContainer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    marginBottom: Spacing.three,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandText: {
    fontSize: 22,
    fontWeight: '800',
  },
  brandSub: {
    fontSize: 12,
    marginTop: 2,
  },
  statsBoard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: Spacing.three,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNum: {
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 10,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    height: '60%',
  },
  searchSection: {
    paddingHorizontal: Spacing.three,
    marginBottom: Spacing.three,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
  },
  searchIcon: {
    marginRight: Spacing.two,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  clearBtn: {
    padding: 4,
  },
  categoriesWrapper: {
    marginBottom: Spacing.three,
  },
  categoriesList: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  categoryPill: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 6,
    borderRadius: 14,
  },
  categoryText: {
    fontSize: 13,
  },
  loaderContainer: {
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
    fontSize: 15,
    fontStyle: 'italic',
    marginBottom: Spacing.three,
  },
  emptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: 8,
    borderRadius: 18,
  },
  emptyCreateText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 13,
  },
  listContent: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  card: {
    borderRadius: 10,
    borderWidth: 1,
    padding: Spacing.three,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.one,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
    marginRight: Spacing.three,
  },
  favBtn: {
    padding: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginBottom: Spacing.two,
  },
  langBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: 8,
  },
  langText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  tagBadge: {
    paddingHorizontal: Spacing.one,
  },
  tagText: {
    fontSize: 11,
  },
  codePreview: {
    backgroundColor: '#18181b',
    borderRadius: 6,
    padding: Spacing.two,
    marginBottom: Spacing.two,
  },
  codePreviewText: {
    color: '#a1a1aa',
    fontSize: 11,
    lineHeight: 15,
  },
  cardDate: {
    fontSize: 10,
    textAlign: 'right',
  },
  fab: {
    position: 'absolute',
    right: Spacing.four,
    bottom: BottomTabInset + Spacing.three,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    zIndex: 99,
  },
});
