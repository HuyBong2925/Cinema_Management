import api from './api';

export interface UserInfoResponse {
  email: string;
  full_name: string;
  roles: string[];
}

export const login = async (usr: string, pwd: string): Promise<void> => {
  await api.post('/api/method/login', { usr, pwd });
};

export const requestOtp = async (email: string): Promise<void> => {
  await api.post('/api/method/cinema_management.api.auth_api.request_otp', { email });
};

export const verifyOtp = async (email: string, otp_code: string): Promise<void> => {
  await api.post('/api/method/cinema_management.api.auth_api.verify_otp', { email, otp_code });
};

export const registerWithOtp = async (email: string, password: string, full_name: string, otp_code: string): Promise<void> => {
  await api.post('/api/method/cinema_management.api.auth_api.register_with_otp', { email, password, full_name, otp_code });
};

export const resetPasswordWithOtp = async (email: string, otp_code: string, new_password: string): Promise<void> => {
  await api.post('/api/method/cinema_management.api.auth_api.reset_password_with_otp', { email, otp_code, new_password });
};

export const checkOtpValidity = async (email: string, otp_code: string): Promise<void> => {
  await api.post('/api/method/cinema_management.api.auth_api.check_otp_validity', { email, otp_code });
};

export const logout = async (): Promise<void> => {
  await api.post('/api/method/logout');
};

export const fetchCurrentUser = async (): Promise<UserInfoResponse> => {
  const response: any = await api.get('/api/method/cinema_management.api.auth_api.get_me');
  return response; // Axios interceptor đã bóc tách data
};
