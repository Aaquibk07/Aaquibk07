import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Auth APIs
export const authAPI = {
  register: (data: any) => api.post('/auth/register', data),
  login: (data: any) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
};

// Employee APIs
export const employeeAPI = {
  create: (data: any) => api.post('/employees', data),
  getAll: () => api.get('/employees'),
  getById: (id: string) => api.get(`/employees/${id}`),
  update: (id: string, data: any) => api.put(`/employees/${id}`, data),
};

// Attendance APIs
export const attendanceAPI = {
  checkIn: (data: any) => api.post('/attendance/checkin', data),
  checkOut: (data: any) => api.post('/attendance/checkout', data),
  getByEmployee: (employeeId: string, month?: string) => 
    api.get(`/attendance/employee/${employeeId}${month ? `?month=${month}` : ''}`),
  getToday: () => api.get('/attendance/today'),
};

// Leave APIs
export const leaveAPI = {
  create: (data: any) => api.post('/leaves', data),
  update: (id: string, data: any) => api.put(`/leaves/${id}`, data),
  getByEmployee: (employeeId: string) => api.get(`/leaves/employee/${employeeId}`),
  getPending: () => api.get('/leaves/pending'),
  getBalance: (employeeId: string) => api.get(`/leaves/balance/${employeeId}`),
};

// Payroll APIs
export const payrollAPI = {
  create: (data: any) => api.post('/payroll', data),
  getByEmployee: (employeeId: string) => api.get(`/payroll/employee/${employeeId}`),
  markPaid: (id: string) => api.put(`/payroll/${id}/mark-paid`),
};

// Performance APIs
export const performanceAPI = {
  create: (data: any) => api.post('/performance', data),
  getByEmployee: (employeeId: string) => api.get(`/performance/employee/${employeeId}`),
  update: (id: string, data: any) => api.put(`/performance/${id}`, data),
};

// Document APIs
export const documentAPI = {
  upload: (data: any) => api.post('/documents', data),
  getByEmployee: (employeeId: string) => api.get(`/documents/employee/${employeeId}`),
};

// Reimbursement APIs
export const reimbursementAPI = {
  create: (data: any) => api.post('/reimbursements', data),
  getByEmployee: (employeeId: string) => api.get(`/reimbursements/employee/${employeeId}`),
  updateStatus: (id: string, status: string, approvedBy: string) => 
    api.put(`/reimbursements/${id}?status=${status}&approved_by=${approvedBy}`),
};

// Department APIs
export const departmentAPI = {
  create: (data: any) => api.post('/departments', data),
  getAll: () => api.get('/departments'),
};

// Announcement APIs
export const announcementAPI = {
  create: (data: any) => api.post('/announcements', data),
  getAll: () => api.get('/announcements'),
};

// Dashboard APIs
export const dashboardAPI = {
  getEmployeeDashboard: (employeeId: string) => api.get(`/dashboard/employee/${employeeId}`),
  getAdminDashboard: () => api.get('/dashboard/admin'),
};

export default api;
