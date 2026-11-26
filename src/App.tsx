import React from 'react';
import { CharacterProvider, useCharacter } from './context/CharacterContext';
import { EditorTab } from './types/diablo';
import { TopBar } from './components/TopBar';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { ToastBanner } from './components/ToastBanner';
import { HeroScreen } from './screens/HeroScreen';
import { StatsScreen } from './screens/StatsScreen';
import { SpellsScreen } from './screens/SpellsScreen';
import { InventoryScreen } from './screens/InventoryScreen';
import { ArmoryScreen } from './screens/ArmoryScreen';
import { SaveManagerScreen } from './screens/SaveManagerScreen';

const EditorWorkspace: React.FC = () => {
  const { activeTab, statusMessage, clearStatusMessage } = useCharacter();

  const renderScreen = () => {
    switch (activeTab) {
      case EditorTab.HERO:
        return <HeroScreen />;
      case EditorTab.STATS:
        return <StatsScreen />;
      case EditorTab.SPELLS:
        return <SpellsScreen />;
      case EditorTab.INVENTORY:
        return <InventoryScreen />;
      case EditorTab.ARMORY:
        return <ArmoryScreen />;
      case EditorTab.SAVES:
        return <SaveManagerScreen />;
      default:
        return <HeroScreen />;
    }
  };

  return (
    <div className="min-h-screen bg-[#0C0908] text-[#E8E0D5] flex flex-col">
      <TopBar />
      <WorkspaceToolbar />
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        {renderScreen()}
      </main>
      <ToastBanner message={statusMessage} onDismiss={clearStatusMessage} />
    </div>
  );
};

export function App() {
  return (
    <CharacterProvider>
      <EditorWorkspace />
    </CharacterProvider>
  );
}

export default App;
