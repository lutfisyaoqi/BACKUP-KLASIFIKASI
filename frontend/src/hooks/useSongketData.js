import { useEffect, useMemo, useState, useCallback } from 'react';
import { explorerApi } from '../services/explorerApi';
import { useDataRefresh } from '../context/DataRefreshContext';

const normalizeKey = (value) => {
  if (!value) return '';
  return value.toString().trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, '-');
};

const normalizeExplorerText = (value) => (value ?? '').toString().trim();

const isVisibleExplorerRecord = (record) => {
  if (!record) return false;
  const name = normalizeExplorerText(record.name).toLowerCase();
  const category = normalizeExplorerText(record.category).toLowerCase();
  const thumbnail = normalizeExplorerText(record.thumbnail);
  const hasDatasetGallery = Array.isArray(record.dataset_gallery) && record.dataset_gallery.length > 0;
  const description = normalizeExplorerText(record.gallery_description || record.description || record.summary || record.history || record.philosophy || record.usage).toLowerCase();

  const containsRejectedToken = ['e2e', 'test', 'dummy', 'sample', 'placeholder'].some((token) => name.includes(token));
  const hasEmptyThumbnail = !thumbnail || thumbnail === 'null' || thumbnail === 'undefined';
  const hasInvalidCategory = category === 'uncategorized' || category === 'unclassified';
  const hasPlaceholderDescription = description === '' || description === 'deskripsi singkat belum tersedia.' || description === 'deskripsi belum tersedia';

  if (!record.published) return false;
  if (containsRejectedToken || hasEmptyThumbnail || hasInvalidCategory || (hasPlaceholderDescription && !hasDatasetGallery)) return false;
  return true;
};

export default function useSongketData() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { refreshVersion } = useDataRefresh();

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await explorerApi.list();
      const visibleRecords = Array.isArray(data) ? data.filter(isVisibleExplorerRecord) : [];
      setRecords(visibleRecords);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshVersion]);

  const grouped = useMemo(() => {
    return records.map((record) => {
      const label = record?.name || record?.label || 'Songket';
      const slug = record?.slug || normalizeKey(label);
      const summary = record?.summary || (typeof record?.history === 'string' ? `${record.history.split('. ')[0]}.` : record?.gallery_description || '');

      return {
        ...record,
        id: record?.id || record?.slug || slug,
        label,
        name: label,
        slug,
        category: record?.category || 'Uncategorized',
        origin: record?.origin || null,
        summary,
        history: record?.history || record?.history_id || null,
        history_id: record?.history_id || record?.history || null,
        philosophy: record?.philosophy || null,
        characteristic: record?.characteristic || record?.characteristics_id || record?.characteristics || null,
        characteristics_id: record?.characteristics_id || record?.characteristic || record?.characteristics || null,
        usage: record?.usage || record?.usage_id || null,
        usage_id: record?.usage_id || record?.usage || null,
        gallery: (record?.dataset_gallery || []).slice(0, 20),
        image_url: record?.image_url || record?.thumbnail || null,
        image: record?.image_url || record?.thumbnail || null,
        keywords: record?.keywords?.length ? record.keywords : [record?.category, record?.origin, label].filter(Boolean),
        popularityBadge: record?.popularityBadge || 'Terkenal',
        sample: { ...record },
      };
    });
  }, [records]);

  const categories = useMemo(() => {
    const categorySet = new Set();
    grouped.forEach((item) => categorySet.add(item.category || 'Uncategorized'));
    return ['All', ...Array.from(categorySet)];
  }, [grouped]);

  return {
    records,
    grouped,
    categories,
    loading,
    error,
    refresh: loadRecords,
  };
}
