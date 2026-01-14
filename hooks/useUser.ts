'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { userAPI } from '@/lib/api';
import { useToast } from '@/contexts/ToastContext';
import { CACHE_KEYS, ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/lib/constants';
import type { Profile, UserSkill, DashboardStats } from '@/types/database';

// Fetchers with proper error handling
const fetchProfile = async (): Promise<Profile> => {
  const result = await userAPI.getProfile();
  if (result.error) {
    throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  if (!result.data) {
    throw new Error(ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  return result.data;
};

const fetchSkills = async (): Promise<UserSkill[]> => {
  const result = await userAPI.getSkills();
  if (result.error) {
    throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  return result.data || [];
};

const fetchDashboardStats = async (): Promise<DashboardStats> => {
  const result = await userAPI.getDashboardStats();
  if (result.error) {
    throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  if (!result.data) {
    throw new Error(ERROR_MESSAGES.FAILED_TO_LOAD);
  }
  return result.data;
};

export function useUser() {
  const toast = useToast();
  const { data: profile, error, isLoading, mutate } = useSWR<Profile>(
    CACHE_KEYS.USER_PROFILE,
    fetchProfile,
    {
      revalidateOnFocus: false,
      onError: (err) => {
        toast.error('Failed to Load Profile', err.message || ERROR_MESSAGES.FAILED_TO_LOAD);
      },
    }
  );

  const updateProfile = useCallback(async (updates: Partial<Profile>) => {
    try {
      const result = await userAPI.updateProfile(updates);
      if (result.error) {
        toast.error('Update Failed', result.error || ERROR_MESSAGES.FAILED_TO_UPDATE);
        throw new Error(result.error);
      }
      if (result.data) {
        mutate(result.data, false);
        toast.success('Success', SUCCESS_MESSAGES.PROFILE_UPDATED);
        return true;
      }
      throw new Error(ERROR_MESSAGES.FAILED_TO_UPDATE);
    } catch (err) {
      const message = err instanceof Error ? err.message : ERROR_MESSAGES.FAILED_TO_UPDATE;
      toast.error('Update Failed', message);
      throw err;
    }
  }, [mutate, toast]);

  return { 
    profile: profile || null, 
    loading: isLoading, 
    error: error?.message || null, 
    updateProfile, 
    refetch: mutate 
  };
}

export function useSkills() {
  const toast = useToast();
  const { data: skills, error, isLoading, mutate } = useSWR<UserSkill[]>(
    CACHE_KEYS.USER_SKILLS,
    fetchSkills,
    {
      revalidateOnFocus: false,
      onError: (err) => {
        toast.error('Failed to Load Skills', err.message || ERROR_MESSAGES.FAILED_TO_LOAD);
      },
    }
  );

  return { 
    skills: skills || [], 
    loading: isLoading, 
    error: error?.message || null, 
    refetch: mutate 
  };
}

export function useDashboardStats() {
  const toast = useToast();
  const { data: stats, error, isLoading, mutate } = useSWR<DashboardStats>(
    CACHE_KEYS.DASHBOARD_STATS,
    fetchDashboardStats,
    {
      revalidateOnFocus: false,
      refreshInterval: 60000, // Refresh every minute
      onError: (err) => {
        toast.error('Failed to Load Stats', err.message || ERROR_MESSAGES.FAILED_TO_LOAD);
      },
    }
  );

  return { 
    stats: stats || null, 
    loading: isLoading, 
    error: error?.message || null, 
    refetch: mutate 
  };
}
