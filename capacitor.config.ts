import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.lovable.beff229c3aa246979aba7f7bcbedd3ab',
  appName: 'ERead Assessment App',
  webDir: 'dist',
  server: {
    url: "https://beff229c-3aa2-4697-9aba-7f7bcbedd3ab.lovableproject.com?forceHideBadge=true",
    cleartext: true
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: "#f97316",
      showSpinner: true,
      spinnerStyle: "small",
      spinnerColor: "#ffffff"
    },
    StatusBar: {
      style: "light",
      backgroundColor: "#f97316",
      overlaysWebView: false
    },
    Keyboard: {
      resize: "body",
      style: "dark",
      resizeOnFullScreen: true
    },
    Device: {},
    Network: {},
    Storage: {},
    CapacitorHttp: {
      enabled: true
    }
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
      keystoreAlias: undefined,
      releaseType: "APK"
    },
    minWebViewVersion: 60,
    permissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.MODIFY_AUDIO_SETTINGS',
      'android.permission.INTERNET',
      'android.permission.ACCESS_NETWORK_STATE'
    ]
  },
  ios: {
    minVersion: "13.0",
    buildOptions: {
      developmentTeam: undefined
    },
    permissions: [
      'NSMicrophoneUsageDescription'
    ]
  }
};

export default config;