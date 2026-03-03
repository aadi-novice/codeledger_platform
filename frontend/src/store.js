import { create } from 'zustand';
import { api } from './api';

// Questions store
export const useQuestionsStore = create((set, get) => ({
  questions: [],
  totalCount: 0,
  stats: null,
  loading: false,
  error: null,
  filters: {
    level: null,
    search: '',
  },

  fetchQuestions: async (page = 1, limit = 50) => {
    set({ loading: true, error: null });
    try {
      const { filters } = get();
      const params = new URLSearchParams();
      if (filters.level) params.append('level', filters.level);
      if (filters.search) params.append('search', filters.search);
      params.append('limit', limit.toString());
      params.append('offset', ((page - 1) * limit).toString());
      
      const response = await api.get(`/questions?${params}`);
      set({ 
        questions: response.questions || response, 
        totalCount: response.total || response.length,
        loading: false 
      });
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },

  fetchStats: async () => {
    try {
      const stats = await api.get('/questions/stats');
      set({ stats });
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  },

  setFilter: (key, value, page = 1, limit = 50) => {
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    }));
    get().fetchQuestions(page, limit);
  },
}));

// Current problem store
export const useProblemStore = create((set, get) => ({
  problem: null,
  solution: null,
  code: '',
  language: 'python',
  loading: true,  // Start with loading=true to avoid flash
  running: false,
  saving: false,
  testResults: null,
  error: null,

  fetchProblem: async (id) => {
    if (!id) {
      set({ error: 'No problem ID provided', loading: false });
      return;
    }
    
    set({ loading: true, error: null, testResults: null, problem: null });
    try {
      console.log('Fetching problem with ID:', id);
      const url = `/questions/${id}`;
      console.log('API URL:', url);
      
      // Fetch problem first
      const problem = await api.get(url);
      console.log('API response:', problem);
      console.log('Fetched problem:', problem?.title);
      
      if (!problem || !problem.id) {
        throw new Error('Problem not found in database');
      }
      
      // Then fetch solution (can fail silently)
      let solution = null;
      try {
        solution = await api.get(`/solutions/${id}?language=python`);
      } catch (e) {
        // No solution yet, that's fine
        console.log('No existing solution found');
      }
      
      // Use code template from problem if available, otherwise fallback
      const defaultCode = problem.code_template?.template || get().getDefaultCode(problem);
      
      set({
        problem,
        solution,
        code: solution?.code || defaultCode,
        loading: false,
        error: null,  // Clear any previous error
      });
    } catch (error) {
      console.error('Error fetching problem:', error);
      console.error('Error stack:', error.stack);
      set({ error: error.message, loading: false, problem: null });
    }
  },

  getDefaultCode: (problem, lang) => {
    const language = lang || 'python';
    if (language === 'java') {
      return `import java.util.*;

public class Solution {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        // ${problem?.title || 'Solution'}
        // Level: ${problem?.level || 'Unknown'}
        
        // Your code here
    }
}
`;
    }
    return `# ${problem?.title || 'Solution'}
# Level: ${problem?.level || 'Unknown'}

def solution():
    # Your code here
    pass

# Read input
if __name__ == "__main__":
    # Example: n = int(input())
    result = solution()
    print(result)
`;
  },

  setCode: (code) => set({ code }),
  
  setLanguage: async (language) => {
    const { problem, code } = get();
    set({ language });
    
    // Try to fetch solution for this language, or get a new template
    if (problem) {
      try {
        const solution = await api.get(`/solutions/${problem.id}?language=${language}`);
        if (solution?.code) {
          set({ code: solution.code, solution });
          return;
        }
      } catch (e) {
        // No solution for this language
      }
      
      // Re-fetch problem to get template in the new language
      try {
        const updatedProblem = await api.get(`/questions/${problem.id}?lang=${language}`);
        if (updatedProblem?.code_template?.template) {
          set({ code: updatedProblem.code_template.template, solution: null });
        } else {
          set({ code: get().getDefaultCode(problem, language), solution: null });
        }
      } catch (e) {
        set({ code: get().getDefaultCode(problem, language), solution: null });
      }
    }
  },

  runCode: async () => {
    const { code, problem, language } = get();
    if (!problem?.test_cases?.length) {
      set({ error: 'No test cases available' });
      return;
    }

    set({ running: true, testResults: null, error: null });
    try {
      const result = await api.post('/runner/run', {
        code,
        language,
        test_cases: problem.test_cases.map((tc) => ({
          input: tc.input,
          expected_output: tc.output,
        })),
      });
      set({ testResults: result, running: false });
      return result;
    } catch (error) {
      set({ error: error.message, running: false });
      return null;
    }
  },

  saveSolution: async () => {
    const { code, problem, language, testResults } = get();
    if (!problem) return;

    set({ saving: true });
    try {
      const solution = await api.post('/solutions', {
        question_id: problem.id,
        language,
        code,
        test_result: testResults ? JSON.stringify(testResults) : null,
        passed: testResults?.all_passed || false,
      });
      set({ solution, saving: false });
      return solution;
    } catch (error) {
      set({ error: error.message, saving: false });
      return null;
    }
  },

  reset: () => set({
    problem: null,
    solution: null,
    code: '',
    testResults: null,
    error: null,
    loading: true,  // Reset to loading state for next problem
  }),
}));

// GitHub store
export const useGitHubStore = create((set, get) => ({
  status: null,
  connecting: false,
  syncing: false,
  deviceCode: null,
  error: null,

  fetchStatus: async () => {
    try {
      const status = await api.get('/github/status');
      set({ status });
    } catch (error) {
      console.error('Failed to fetch GitHub status:', error);
    }
  },

  startConnect: async () => {
    set({ connecting: true, error: null });
    try {
      const deviceCode = await api.post('/github/device-code');
      set({ deviceCode, connecting: false });
      return deviceCode;
    } catch (error) {
      set({ error: error.message, connecting: false });
      return null;
    }
  },

  pollToken: async () => {
    const { deviceCode } = get();
    if (!deviceCode) return null;

    try {
      const result = await api.post(`/github/poll-token?device_code=${deviceCode.device_code}`);
      if (result.status === 'success') {
        set({ deviceCode: null });
        get().fetchStatus();
      }
      return result;
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  },

  disconnect: async () => {
    try {
      await api.post('/github/disconnect');
      set({ status: { connected: false } });
    } catch (error) {
      set({ error: error.message });
    }
  },

  sync: async () => {
    set({ syncing: true });
    try {
      const result = await api.post('/github/sync');
      set({ syncing: false });
      get().fetchStatus();
      return result;
    } catch (error) {
      set({ error: error.message, syncing: false });
      return null;
    }
  },
}));
