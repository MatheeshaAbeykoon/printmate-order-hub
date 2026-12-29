import { Platform } from 'react-native';
import { io } from 'socket.io-client';
import * as Notifications from 'expo-notifications';
import { normalizeBaseUrl, registerExpoPushToken } from './mobileApi';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

let socketInstance = null;
let currentSocketUrl = null;

export function connectMobileSocket(baseUrl) {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  if (socketInstance && currentSocketUrl === cleanUrl) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
  }

  currentSocketUrl = cleanUrl;
  socketInstance = io(cleanUrl, {
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 10,
  });

  return socketInstance;
}

export async function setupMobilePushNotifications(baseUrl, { role, phone } = {}) {
  if (Platform.OS === 'web') {
    return { granted: false };
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('printmate-alerts', {
        name: 'PrintMate Order Alerts',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 200, 250],
        lightColor: '#2563EB',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return { granted: false };
    }

    // Attempt Expo Push Token registration when running in standalone/dev build
    try {
      const tokenResponse = await Notifications.getExpoPushTokenAsync();
      if (tokenResponse?.data) {
        await registerExpoPushToken(baseUrl, {
          role,
          phone,
          token: tokenResponse.data,
        });
      }
    } catch {
      // Running inside Expo Go without EAS projectId: local OS notifications still fire live via Socket.io
    }

    return { granted: true };
  } catch {
    return { granted: false };
  }
}

export async function showLocalMobileNotification({ title, body, data = {} }) {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        data,
      },
      trigger: null,
    });
  } catch {
    // Ignore if notifications denied on device
  }
}
