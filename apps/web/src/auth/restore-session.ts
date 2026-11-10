import axios from 'axios';
import { getMe } from '../api/auth';
import { clearSession } from './session';

export async function restoreSession() {
  try {
    return await getMe();
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 403) {
      clearSession();
      return null;
    }
    throw error;
  }
}
