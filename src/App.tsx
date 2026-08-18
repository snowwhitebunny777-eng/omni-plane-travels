import { useEffect } from 'react';
import { GameProvider, useGame } from './context/GameContext';
import { UISettingsProvider } from './context/UISettingsContext';
import { AudioPlayerProvider } from './context/AudioPlayerContext';
import ErrorBoundary from './components/ErrorBoundary';
import StartScreen from './components/start/StartScreen';
import SettingsScreen from './components/SettingsScreen';
import GameScreen from './components/game/GameScreen';
import EventsScreen from './components/event/EventsScreen';
import UserCenterPage from './components/UserCenterPage';
import { useAuthStore } from './stores/authStore';
import { useAdaptiveTheme } from './theme/useAdaptiveTheme';
import { reportDepth } from './modules/playTracker';
import TelemetryConsentBanner from './components/TelemetryConsentBanner';
import DesktopPet from './components/shared/DesktopPet';
import { PhoneFloatingIcon } from './components/game/panels/phone/PhoneFloatingIcon';

function AppContent() {
  const { state } = useGame();
  const checkAuth = useAuthStore(s => s.checkAuth);
  useAdaptiveTheme();

  useEffect(() => { checkAuth(); }, [checkAuth]);

  useEffect(() => {
    if (state.currentScreen === 'game') reportDepth('game');
    else if (state.currentScreen === 'events') reportDepth('events');
    else reportDepth('home');
  }, [state.currentScreen]);

  if (state.currentScreen === 'settings') {
    const previousScreen = state.screenHistory[state.screenHistory.length - 1];
    return (
      <div className="settings-route">
        {previousScreen === 'game' ? <GameScreen /> : <StartScreen />}
        <SettingsScreen />
        <PhoneFloatingIcon />
      </div>
    );
  }

  let content: React.ReactNode;
  switch (state.currentScreen) {
    case 'events': content = <EventsScreen />; break;
    case 'game': content = <GameScreen />; break;
    case 'user-center': content = <UserCenterPage />; break;
    default: content = <StartScreen />; break;
  }

  return (
    <>
      {content}
      <PhoneFloatingIcon />
    </>
  );
}

export default function App() {
  return (
    <>
      <ErrorBoundary>
        <UISettingsProvider>
          <AudioPlayerProvider>
            <GameProvider>
              <AppContent />
            </GameProvider>
          </AudioPlayerProvider>
          <TelemetryConsentBanner />
        </UISettingsProvider>
      </ErrorBoundary>
      <DesktopPet />
    </>
  );
}