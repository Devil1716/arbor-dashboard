import { CameraFeed } from '@/components/CameraFeed';
import { DriveControls } from '@/components/DriveControls';
import { ModeList } from '@/components/ModeList';
import { PositionCard } from '@/components/PositionCard';
import { QuickActions } from '@/components/QuickActions';
import { SensorPanel } from '@/components/SensorPanel';
import { SpeedCard } from '@/components/SpeedCard';

export function Dashboard() {
  return (
    <div data-testid="dashboard" className="grid gap-3 lg:grid-cols-12">
      <div className="lg:col-span-7 lg:col-start-1 lg:row-start-1">
        <CameraFeed />
      </div>
      <div className="lg:col-span-7 lg:col-start-1 lg:row-start-2">
        <QuickActions />
      </div>
      <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 lg:self-start">
        <SpeedCard />
      </div>
      <div className="lg:col-span-7 lg:col-start-1 lg:row-start-3">
        <ModeList />
      </div>
      <div className="lg:col-span-7 lg:col-start-1 lg:row-start-4">
        <DriveControls />
      </div>
      <div className="lg:col-span-5 lg:col-start-8 lg:row-start-3">
        <SensorPanel />
      </div>
      <div className="lg:col-span-5 lg:col-start-8 lg:row-start-4">
        <PositionCard />
      </div>
    </div>
  );
}
