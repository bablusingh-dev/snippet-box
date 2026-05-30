import React, { useState } from 'react';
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
  Star,
  X,
  Heart,
} from 'lucide-react-native';
import { getSnippets, toggleSnippetFavorite, Snippet } from '@/utils/db';
import { Colors, Spacing, Fonts, BottomTabInset } from '@/constants/theme';

export default function FavoritesScreen() {
  const router = useRouter();
  const systemScheme = useColorScheme();
  const activeColors = Colors[systemScheme === 'dark' ? 'dark' : 'light'];

  const [favorites, setFavorites] = useState<Snippet[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Reload data whenever screen is focused
  useFocusEffect(
    React.useCallback(() => {
      loadFavoritesData();
    }, [searchQuery])
  );

  const loadFavoritesData = async () => {
    setIsLoading(true);
    try {
      const data = await getSnippets({
        searchQuery: searchQuery ? searchQuery.trim() : undefined,
        isFavoriteOnly: true,
      });
      setFavorites(data);
    } catch (e) {
      console.error('Failed to load favorites:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleFav = async (item: Snippet) => {
    try {
      await toggleSnippetFavorite(item.id, true);
      // Fade out from the favorites list immediately
      setFavorites((prev) => prev.filter((s) => s.id !== item.id));
    } catch (e) {
      console.error('Failed to unfavorite:', e);
    }
  };

  const renderSnippetCard = ({ item }: { item: Snippet }) => {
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
            <Star size={18} color="#eab308" fill="#eab308" />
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
      {/* Title Header */}
      <View style={styles.titleContainer}>
        <Text style={[styles.titleText, { color: activeColors.text }]}>Favorites</Text>
        <Text style={[styles.subtitleText, { color: activeColors.textSecondary }]}>
          Your collection of key snippets.
        </Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={[styles.searchContainer, { backgroundColor: activeColors.backgroundElement, borderColor: activeColors.backgroundSelected }]}>
          <Search size={18} color="#71717a" style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: activeColors.text }]}
            placeholder="Search favorites..."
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

      {/* Favorites List */}
      {isLoading && favorites.length === 0 ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#eab308" />
        </View>
      ) : favorites.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Heart size={44} color="#ef4444" style={{ marginBottom: Spacing.two }} />
          <Text style={[styles.emptyText, { color: activeColors.textSecondary }]}>
            No favorites yet.
          </Text>
          <Text style={[styles.emptyHint, { color: '#71717a' }]}>
            Tap the star icon on any snippet details page to mark it as favorite.
          </Text>
        </View>
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderSnippetCard}
          contentContainerStyle={[styles.listContent, { paddingBottom: BottomTabInset + Spacing.five }]}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  titleContainer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    marginBottom: Spacing.three,
  },
  titleText: {
    fontSize: 24,
    fontWeight: '800',
  },
  subtitleText: {
    fontSize: 13,
    marginTop: 2,
  },
  searchSection: {
    paddingHorizontal: Spacing.three,
    marginBottom: Spacing.four,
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
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.six,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: Spacing.one,
  },
  emptyHint: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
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
});
