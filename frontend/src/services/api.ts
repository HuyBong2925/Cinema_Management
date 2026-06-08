import axios from 'axios';

const api = axios.create({
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  }
});

// Interceptor to unwrap Frappe's {"message": {"status": "success", "data": [...]}} structure
api.interceptors.response.use(
  (response) => {
    const resData = response.data;
    if (resData && resData.message && resData.message.status === 'success') {
      return resData.message.data !== undefined ? resData.message.data : resData.message;
    }
    return response.data;
  },
  (error) => {
    let errorMessage = error.message;
    if (error.response && error.response.data) {
      if (error.response.data._server_messages) {
        try {
          const messages = JSON.parse(error.response.data._server_messages);
          if (messages && messages.length > 0) {
            const msgObj = JSON.parse(messages[0]);
            if (msgObj.message) {
              errorMessage = msgObj.message;
            }
          }
        } catch (e) {
          console.error('Error parsing _server_messages', e);
        }
      } else if (error.response.data.message) {
          errorMessage = typeof error.response.data.message === 'string' ? error.response.data.message : error.message;
      }
    }
    
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
        // Clear auth store and redirect to login
        localStorage.removeItem('auth-storage');
        if (window.location.pathname !== '/login') {
            window.location.href = '/login';
        }
    }
    
    error.message = errorMessage;
    return Promise.reject(error);
  }
);

export default api;
