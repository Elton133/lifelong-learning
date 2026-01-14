import axios, { AxiosRequestConfig, AxiosError } from 'axios';
import { supabase } from './supabase/client';
import type {
  Profile,
  UserSkill,
  LearningContent,
  Playlist,
  LearningSession,
  Insight,
  DashboardStats,
  ApiResponse,
} from '@/types/database';

// Backend API URL - used for server-side operations when needed
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
import { API_CONFIG, ERROR_MESSAGES } from './constants';

// Axios client for backend API calls (used for operations that require server processing)
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: API_CONFIG.REQUEST_TIMEOUT,
});

// Request interceptor - Add auth token
apiClient.interceptors.request.use(
  async (config) => {
    // Get auth token from Supabase
    if (typeof window !== 'undefined') {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          config.headers.Authorization = `Bearer ${session.access_token}`;
        }
      } catch (error) {
        // Silently fail - request will proceed without token
        if (process.env.NODE_ENV === 'development') {
          console.warn('[API] Failed to get auth token:', error);
        }
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors globally
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    // Handle 401 Unauthorized - token might be expired
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        // Try to refresh the session
        if (typeof window !== 'undefined') {
          const { data: { session } } = await supabase.auth.refreshSession();
          if (session?.access_token && originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${session.access_token}`;
            return apiClient(originalRequest);
          }
        }
      } catch (refreshError) {
        // Refresh failed - redirect to login
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Retry logic helper
async function retryRequest<T>(
  requestFn: () => Promise<T>,
  retries: number = API_CONFIG.RETRY_ATTEMPTS,
  delay: number = API_CONFIG.RETRY_DELAY
): Promise<T> {
  try {
    return await requestFn();
  } catch (error) {
    if (retries > 0 && axios.isAxiosError(error)) {
      // Only retry on network errors or 5xx errors
      if (!error.response || (error.response.status >= 500 && error.response.status < 600)) {
        await new Promise(resolve => setTimeout(resolve, delay));
        return retryRequest(requestFn, retries - 1, delay * 2); // Exponential backoff
      }
    }
    throw error;
  }
}

// Helper function for backend API calls using axios with retry logic
async function fetchAPI<T>(endpoint: string, options?: AxiosRequestConfig): Promise<ApiResponse<T>> {
  try {
    const response = await retryRequest(() => apiClient.request<T>({
      url: endpoint,
      ...options,
    }));
    return { data: response.data };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const message = error.response?.data?.message || error.message || ERROR_MESSAGES.UNKNOWN_ERROR;
      return { error: message };
    }
    return { error: ERROR_MESSAGES.NETWORK_ERROR };
  }
}

// SWR fetcher using axios for backend API calls
export const swrFetcher = async <T>(url: string): Promise<T> => {
  try {
    const response = await retryRequest(() => apiClient.get<T>(url));
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(error.response?.data?.message || error.message || ERROR_MESSAGES.FAILED_TO_LOAD);
    }
    throw new Error(ERROR_MESSAGES.NETWORK_ERROR);
  }
};

// ============================================================================
// Frontend APIs - Use Supabase directly for real-time user data
// ============================================================================

// User API - Uses Supabase for real-time user data
export const userAPI = {
  async getProfile(): Promise<ApiResponse<Profile>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      
      if (error) throw error;
      return { data: data as Profile };
    } catch (error) {
      console.error('Error fetching profile:', error);
      return { error: 'Failed to fetch profile' };
    }
  },

  async updateProfile(updates: Partial<Profile>): Promise<ApiResponse<Profile>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
        .select()
        .single();
      
      if (error) throw error;
      return { data: data as Profile };
    } catch (error) {
      console.error('Error updating profile:', error);
      return { error: 'Failed to update profile' };
    }
  },

  async getSkills(): Promise<ApiResponse<UserSkill[]>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      const { data, error } = await supabase
        .from('user_skills')
        .select(`
          *,
          skill:skills(*)
        `)
        .eq('user_id', user.id);
      
      if (error) throw error;
      return { data: (data || []) as UserSkill[] };
    } catch (error) {
      console.error('Error fetching skills:', error);
      return { error: 'Failed to fetch skills' };
    }
  },

  async getDashboardStats(): Promise<ApiResponse<DashboardStats>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      // Get profile for streak and XP
      const { data: profile } = await supabase
        .from('profiles')
        .select('streak_count, total_xp')
        .eq('id', user.id)
        .single();
      
      // Get skills count that are improving
      const { data: skills } = await supabase
        .from('user_skills')
        .select('id, growth_velocity')
        .eq('user_id', user.id)
        .gt('growth_velocity', 0);
      
      // Get today's learning time
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const { data: sessions } = await supabase
        .from('learning_sessions')
        .select('time_spent')
        .eq('user_id', user.id)
        .gte('started_at', today.toISOString());
      
      const timeToday = sessions?.reduce((acc, s) => acc + (s.time_spent || 0), 0) || 0;
      
      // Calculate weekly progress
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - 7);
      weekStart.setHours(0, 0, 0, 0);
      
      const { data: weekSessions } = await supabase
        .from('learning_sessions')
        .select('started_at, xp_earned')
        .eq('user_id', user.id)
        .gte('started_at', weekStart.toISOString())
        .not('completed_at', 'is', null);
      
      // Group by day for weekly progress
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const weeklyProgress = days.map(day => ({
        day,
        xp_earned: 0,
        sessions_completed: 0,
      }));
      
      weekSessions?.forEach(session => {
        const sessionDate = new Date(session.started_at);
        const dayName = days[sessionDate.getDay()];
        const dayEntry = weeklyProgress.find(d => d.day === dayName);
        if (dayEntry) {
          dayEntry.xp_earned += session.xp_earned || 0;
          dayEntry.sessions_completed += 1;
        }
      });
      
      return {
        data: {
          streak_count: profile?.streak_count || 0,
          total_xp: profile?.total_xp || 0,
          skills_improving: skills?.length || 0,
          time_invested_today: Math.round(timeToday / 60), // Convert to minutes
          weekly_progress: weeklyProgress,
        }
      };
    } catch (error) {
      console.error('Error fetching stats:', error);
      return { error: 'Failed to fetch dashboard stats' };
    }
  },
};

// Content API - Uses Supabase for learning content
export const contentAPI = {
  async getAll(filters?: {
    skill?: string;
    difficulty?: string;
    type?: string;
    category?: string;
  }): Promise<ApiResponse<LearningContent[]>> {
    try {
      let query = supabase.from('learning_content').select('*');
      
      if (filters?.difficulty) {
        query = query.eq('difficulty', filters.difficulty);
      }
      if (filters?.type) {
        query = query.eq('content_type', filters.type);
      }
      if (filters?.category) {
        query = query.eq('category', filters.category);
      }
      // Skill filtering would need array contains operation
      if (filters?.skill) {
        query = query.contains('skill_ids', [filters.skill]);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return { data: (data || []) as LearningContent[] };
    } catch (error) {
      console.error('Error fetching content:', error);
      return { error: 'Failed to fetch content' };
    }
  },

  async getById(id: string): Promise<ApiResponse<LearningContent>> {
    try {
      const { data, error } = await supabase
        .from('learning_content')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      return { data: data as LearningContent };
    } catch (error) {
      console.error('Error fetching content:', error);
      return { error: 'Content not found' };
    }
  },

  async startSession(contentId: string): Promise<ApiResponse<LearningSession>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      const { data, error } = await supabase
        .from('learning_sessions')
        .insert({
          user_id: user.id,
          content_id: contentId,
          started_at: new Date().toISOString(),
        })
        .select()
        .single();
      
      if (error) throw error;
      return { data: data as LearningSession };
    } catch (error) {
      console.error('Error starting session:', error);
      return { error: 'Failed to start session' };
    }
  },

  async completeSession(
    contentId: string,
    sessionData: { performance_score: number; time_spent: number; sessionId?: string }
  ): Promise<ApiResponse<LearningSession>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      // Get content for XP calculation
      const { data: content } = await supabase
        .from('learning_content')
        .select('xp_reward')
        .eq('id', contentId)
        .single();
      
      const xpEarned = Math.round((content?.xp_reward || 10) * (1 + sessionData.performance_score / 200));
      
      // Update session. If the caller provided a `sessionId`, prefer it to avoid
      // ambiguity; otherwise match by content + user + open session.
      let updateQuery = supabase.from('learning_sessions').update({
        completed_at: new Date().toISOString(),
        performance_score: sessionData.performance_score,
        time_spent: sessionData.time_spent,
        xp_earned: xpEarned,
      })
      .eq('user_id', user.id)
      .is('completed_at', null);

      if (sessionData.sessionId) {
        updateQuery = updateQuery.eq('id', sessionData.sessionId);
      } else {
        updateQuery = updateQuery.eq('content_id', contentId);
      }

      // Use maybeSingle() to avoid PostgREST error when 0 rows are returned.
      const updateResult = await updateQuery.select().maybeSingle();
      const sessionDataRow = updateResult.data as LearningSession | null;
      const updateError = updateResult.error;

      // Check for real errors (not just "no rows found")
      // PGRST116 ("no rows returned") can occur when UPDATE affects 0 rows,
      // which is expected when no active session exists to update.
      // We handle this gracefully by proceeding to create a new session.
      if (updateError && updateError.code !== 'PGRST116') {
        console.error('Supabase update error completing session:', updateError);
        throw updateError;
      }

      let finalSession: LearningSession | null = sessionDataRow || null;

      if (!finalSession) {
        // No active session found to update (already completed or never started).
        // Create a completed session record so new users who finish content
        // without an explicit start still get a session and XP.
        const now = new Date();
        const startedAt = new Date(now.getTime() - (sessionData.time_spent || 0) * 1000).toISOString();
        const completedAt = now.toISOString();

        const { data: inserted, error: insertError } = await supabase
          .from('learning_sessions')
          .insert({
            user_id: user.id,
            content_id: contentId,
            started_at: startedAt,
            completed_at: completedAt,
            performance_score: sessionData.performance_score,
            time_spent: sessionData.time_spent,
            xp_earned: xpEarned,
          })
          .select()
          .single();

        if (insertError) {
          console.error('Error inserting new completed session:', insertError);
          throw insertError;
        }

        finalSession = inserted as LearningSession;
      }

      // Update user's total XP
      const rpcResult = await supabase.rpc('increment_user_xp', { user_id: user.id, xp_amount: xpEarned });
      if (rpcResult?.error) {
        console.error('Error incrementing user xp:', rpcResult.error);
        return { error: rpcResult.error.message || 'Failed to increment user xp' };
      }

      return { data: finalSession as LearningSession };
    } catch (error) {
      // Improved error logging: capture message, stack and any non-enumerable properties
      try {
        if (error instanceof Error) {
          console.error('Error completing session:', error.message, error.stack);
          return { error: error.message || 'Failed to complete session' };
        }

        if (typeof error === 'object' && error !== null) {
          // include non-enumerable and custom props
          const serial = JSON.stringify(error, Object.getOwnPropertyNames(error));
          console.error('Error completing session (object):', serial);
          const errObj = error as Record<string, unknown>;
          const maybeMessage = typeof errObj['message'] === 'string' ? (errObj['message'] as string) : undefined;
          const maybeError = typeof errObj['error'] === 'string' ? (errObj['error'] as string) : undefined;
          const msg = maybeMessage || maybeError || serial;
          return { error: msg || 'Failed to complete session' };
        }

        console.error('Error completing session (unknown):', error);
        return { error: 'Failed to complete session' };
      } catch (logErr) {
        console.error('Error while logging original error:', logErr);
        return { error: 'Failed to complete session' };
      }
    }
  },
};

// Playlist API - Uses Supabase with AI-powered generation
export const playlistAPI = {
  async getDaily(): Promise<ApiResponse<Playlist>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      // Get today's playlist
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const { data: playlist, error } = await supabase
        .from('playlists')
        .select('*')
        .eq('user_id', user.id)
        .eq('playlist_type', 'daily')
        .eq('is_active', true)
        .gte('created_at', today.toISOString())
        .single();
      
      if (error || !playlist) {
        // No playlist exists for today, generate one
        return await playlistAPI.generate();
      }
      
      // Get content for the playlist
      if (playlist.content_ids && playlist.content_ids.length > 0) {
        const { data: contents } = await supabase
          .from('learning_content')
          .select('*')
          .in('id', playlist.content_ids);
        
        return { 
          data: { 
            ...playlist, 
            contents: contents as LearningContent[] 
          } as Playlist 
        };
      }
      
      return { data: playlist as Playlist };
    } catch (error) {
      console.error('Error fetching playlist:', error);
      return { error: 'Failed to fetch playlist' };
    }
  },

  async getRecommended(): Promise<ApiResponse<Playlist[]>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      const { data, error } = await supabase
        .from('playlists')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      return { data: (data || []) as Playlist[] };
    } catch (error) {
      console.error('Error fetching playlists:', error);
      return { error: 'Failed to fetch playlists' };
    }
  },

  async generate(options?: { goalId?: string }): Promise<ApiResponse<Playlist>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      // Get user profile for personalization
      const { data: profile } = await supabase
        .from('profiles')
        .select('learning_style, career_goals, interests')
        .eq('id', user.id)
        .single();
      
      // Get user skills to identify areas for improvement
      const { data: userSkills } = await supabase
        .from('user_skills')
        .select('skill_id, mastery_level, skill:skills(name)')
        .eq('user_id', user.id)
        .order('mastery_level', { ascending: true });
      
      // Get user preferences from localStorage
      const prefsString = typeof window !== 'undefined' 
        ? localStorage.getItem('userPreferences') 
        : null;
      const prefs = prefsString ? JSON.parse(prefsString) : {};
      
      // Build intelligent content query based on user context
      let query = supabase.from('learning_content').select('*');
      
      // Filter by user interests (categories) - prioritize content matching user's interests
      const userInterests = profile?.interests || prefs?.interests || [];
      if (userInterests.length > 0) {
        query = query.in('category', userInterests);
      }
      
      // Prioritize content for skills with lower mastery
      const lowMasterySkillIds = userSkills
        ?.filter(s => s.mastery_level < 50)
        .map(s => s.skill_id) || [];
      
      if (lowMasterySkillIds.length > 0) {
        query = query.overlaps('skill_ids', lowMasterySkillIds);
      }
      
      // Filter by difficulty based on user's time commitment and learning style
      if (prefs.dailyTime === '5') {
        query = query.eq('difficulty', 'beginner').lte('estimated_duration', 5);
      } else if (prefs.dailyTime === '15') {
        query = query.lte('estimated_duration', 15);
      } else {
        query = query.lte('estimated_duration', 30);
      }
      
      // Prefer content type based on learning style
      if (profile?.learning_style === 'visual' || profile?.learning_style === 'video') {
        query = query.eq('content_type', 'video');
      } else if (profile?.learning_style === 'hands-on') {
        query = query.in('content_type', ['interactive', 'sandbox']);
      }
      
      query = query.limit(5);
      
      const { data: contents, error: contentError } = await query;
      if (contentError) throw contentError;
      
      // Create personalized playlist
      const { data: playlist, error } = await supabase
        .from('playlists')
        .insert({
          user_id: user.id,
          title: options?.goalId ? 'Goal-based Learning Path' : "Today's Learning Path",
          description: 'AI-personalized content based on your skills and preferences',
          content_ids: contents?.map(c => c.id) || [],
          playlist_type: options?.goalId ? 'goal-based' : 'daily',
          is_active: true,
          expires_at: new Date(Date.now() + 86400000).toISOString(),
        })
        .select()
        .single();
      
      if (error) throw error;
      
      return { 
        data: { 
          ...playlist, 
          contents: contents as LearningContent[] 
        } as Playlist 
      };
    } catch (error) {
      console.error('Error generating playlist:', error);
      return { error: 'Failed to generate playlist' };
    }
  },
};

// Sessions API - Uses Supabase for session data
export const sessionsAPI = {
  async getRecent(limit = 10): Promise<ApiResponse<LearningSession[]>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      const { data, error } = await supabase
        .from('learning_sessions')
        .select(`
          *,
          content:learning_content(*)
        `)
        .eq('user_id', user.id)
        .order('started_at', { ascending: false })
        .limit(limit);
      
      if (error) throw error;
      return { data: (data || []) as LearningSession[] };
    } catch (error) {
      console.error('Error fetching sessions:', error);
      return { error: 'Failed to fetch sessions' };
    }
  },
};

// Insights API - Uses Supabase with AI-generated insights
export const insightsAPI = {
  async getAll(): Promise<ApiResponse<Insight[]>> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { error: 'Not authenticated' };
      }
      
      const { data, error } = await supabase
        .from('insights')
        .select(`
          *,
          action_content:learning_content(*)
        `)
        .eq('user_id', user.id)
        .order('priority', { ascending: false })
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return { data: (data || []) as Insight[] };
    } catch (error) {
      console.error('Error fetching insights:', error);
      return { error: 'Failed to fetch insights' };
    }
  },

  async markRead(id: string): Promise<ApiResponse<Insight>> {
    try {
      const { data, error } = await supabase
        .from('insights')
        .update({ is_read: true })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return { data: data as Insight };
    } catch (error) {
      console.error('Error marking insight read:', error);
      return { error: 'Failed to mark insight as read' };
    }
  },

  async dismiss(id: string): Promise<ApiResponse<void>> {
    try {
      const { error } = await supabase
        .from('insights')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      return { data: undefined };
    } catch (error) {
      console.error('Error dismissing insight:', error);
      return { error: 'Failed to dismiss insight' };
    }
  },
};

export { fetchAPI };
