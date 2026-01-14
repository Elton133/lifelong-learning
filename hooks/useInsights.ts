'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { insightsAPI } from '@/lib/api';
import { useToast } from '@/contexts/ToastContext';
import { CACHE_KEYS, ERROR_MESSAGES } from '@/lib/constants';
import type { Insight } from '@/types/database';

// Fetcher with proper error handling
const fetchInsights = async (): Promise<Insight[]> => {
  const result = await insightsAPI.getAll();
  if (result.error) {
    throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  return result.data || [];
};

export function useInsights() {
  const toast = useToast();
  const { data: insights, error, isLoading, mutate } = useSWR<Insight[]>(
    CACHE_KEYS.INSIGHTS,
    fetchInsights,
    {
      revalidateOnFocus: false,
      onError: (err) => {
        toast.error('Failed to Load Insights', err.message || ERROR_MESSAGES.FAILED_TO_LOAD);
      },
    }
  );

  const markRead = useCallback(async (id: string) => {
    try {
      const result = await insightsAPI.markRead(id);
      if (result.error) {
        toast.error('Failed to Mark Read', result.error || ERROR_MESSAGES.FAILED_TO_UPDATE);
        throw new Error(result.error);
      }
      // Optimistically update the cache
      mutate(
        insights?.map(i => i.id === id ? { ...i, is_read: true } : i),
        false
      );
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : ERROR_MESSAGES.FAILED_TO_UPDATE;
      toast.error('Failed to Mark Read', message);
      throw err;
    }
  }, [insights, mutate, toast]);

  const dismiss = useCallback(async (id: string) => {
    try {
      const result = await insightsAPI.dismiss(id);
      if (result.error) {
        toast.error('Failed to Dismiss', result.error || ERROR_MESSAGES.FAILED_TO_DELETE);
        throw new Error(result.error);
      }
      // Optimistically remove from cache
      mutate(
        insights?.filter(i => i.id !== id),
        false
      );
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : ERROR_MESSAGES.FAILED_TO_DELETE;
      toast.error('Failed to Dismiss', message);
      throw err;
    }
  }, [insights, mutate, toast]);

  return { 
    insights: insights || [], 
    loading: isLoading, 
    error: error?.message || null, 
    markRead,
    dismiss,
    refetch: mutate 
  };
}
