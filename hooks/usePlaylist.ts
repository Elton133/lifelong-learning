'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { playlistAPI, contentAPI } from '@/lib/api';
import { useToast } from '@/contexts/ToastContext';
import { CACHE_KEYS, ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/lib/constants';
import type { Playlist, LearningContent } from '@/types/database';

// Fetchers with proper error handling
const fetchDailyPlaylist = async (): Promise<Playlist> => {
  const result = await playlistAPI.getDaily();
  if (result.error) {
    throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  if (!result.data) {
    throw new Error(ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  return result.data;
};

const fetchContent = async (id: string): Promise<LearningContent> => {
  const result = await contentAPI.getById(id);
  if (result.error) {
    throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  if (!result.data) {
    throw new Error(ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  return result.data;
};

const fetchAllContent = async (): Promise<LearningContent[]> => {
  const result = await contentAPI.getAll();
  if (result.error) {
    throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  return result.data || [];
};

export function usePlaylist() {
  const toast = useToast();
  const { data: playlist, error, isLoading, mutate } = useSWR<Playlist>(
    CACHE_KEYS.DAILY_PLAYLIST,
    fetchDailyPlaylist,
    {
      revalidateOnFocus: false,
      onError: (err) => {
        toast.error('Failed to Load Playlist', err.message || ERROR_MESSAGES.FAILED_TO_LOAD);
      },
    }
  );

  const generateNew = useCallback(async (options?: { goalId?: string }) => {
    try {
      const result = await playlistAPI.generate(options);
      if (result.error) {
        toast.error('Generation Failed', result.error || ERROR_MESSAGES.FAILED_TO_CREATE);
        throw new Error(result.error);
      }
      if (result.data) {
        mutate(result.data, false);
        toast.success('Success', SUCCESS_MESSAGES.PLAYLIST_GENERATED);
        return true;
      }
      throw new Error(ERROR_MESSAGES.FAILED_TO_CREATE);
    } catch (err) {
      const message = err instanceof Error ? err.message : ERROR_MESSAGES.FAILED_TO_CREATE;
      toast.error('Generation Failed', message);
      throw err;
    }
  }, [mutate, toast]);

  return { 
    playlist: playlist || null, 
    loading: isLoading, 
    error: error?.message || null, 
    generateNew, 
    refetch: mutate 
  };
}

export function useContent(id?: string) {
  const toast = useToast();
  const { data: content, error, isLoading, mutate } = useSWR<LearningContent>(
    id ? `/content/${id}` : null,
    () => id ? fetchContent(id) : Promise.reject(new Error('Content ID is required')),
    {
      revalidateOnFocus: false,
      onError: (err) => {
        toast.error('Failed to Load Content', err.message || ERROR_MESSAGES.FAILED_TO_LOAD);
      },
    }
  );

  return { 
    content: content || null, 
    loading: isLoading, 
    error: error?.message || null, 
    refetch: mutate 
  };
}

export function useContentList(filters?: {
  skill?: string;
  difficulty?: string;
  type?: string;
}) {
  const toast = useToast();
  const cacheKey = filters 
    ? `/content?${new URLSearchParams(filters as Record<string, string>).toString()}`
    : '/content';

  const { data: contents, error, isLoading, mutate } = useSWR<LearningContent[]>(
    cacheKey,
    fetchAllContent,
    {
      revalidateOnFocus: false,
      onError: (err) => {
        toast.error('Failed to Load Content', err.message || ERROR_MESSAGES.FAILED_TO_LOAD);
      },
    }
  );

  return { 
    contents: contents || [], 
    loading: isLoading, 
    error: error?.message || null, 
    refetch: mutate 
  };
}
