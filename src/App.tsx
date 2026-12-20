import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Layout } from '@/components/Layout';
import { LinkAnnouncer } from '@/components/LinkAnnouncer';
import { Dashboard } from '@/pages/Dashboard';
import { Settings } from '@/pages/Settings';
import { AutoUpdater } from '@/components/AutoUpdater';
import { bindLinkLifecycle } from '@/lib/lifecycle';
import { wsService } from '@/lib/ws';
import { useRobotStore } from '@/store/useRobotStore';
import 'sonner/dist/styles.css';

function App() {
  useEffect(() => {
    const unbind = bindLinkLifecycle(wsService);
    useRobotStore.getState().init();
    return unbind;
  }, []);

  return (
    <BrowserRouter>
      <Toaster
        theme="dark"
        position="top-center"
        offset={12}
        duration={2800}
        toastOptions={{
          style: {
            background: '#1C1E21',
            color: '#F3F1EC',
            border: '1px solid rgba(243,241,236,0.12)',
            boxShadow: 'none',
          },
        }}
      />
      <LinkAnnouncer />
      <AutoUpdater />
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
