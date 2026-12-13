import { CameraFeed } from '@/components/CameraFeed';
import { DriveControls } from '@/components/DriveControls';
import { ModeList } from '@/components/ModeList';
import { PositionCard } from '@/components/PositionCard';
import { QuickActions } from '@/components/QuickActions';
import { SensorPanel } from '@/components/SensorPanel';
import { SpeedCard } from '@/components/SpeedCard';
import { TelemetryStrip } from '@/components/TelemetryStrip';

export function Dashboard() {
  return (
    <div data-testid="dashboard" className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:items-start lg:gap-4">
      <div className="flex flex-col gap-3 lg:col-span-7">
        <CameraFeed />
        <QuickActions />
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-5 lg:items-start">
          <div className="lg:col-span-3">
            <DriveControls />
          </div>
          <div className="order-last lg:order-none lg:col-span-2">
            <SpeedCard />
          </div>
          <div className="lg:hidden">
            <TelemetryStrip />
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-3 lg:col-span-5">
        <div className="hidden lg:block">
          <TelemetryStrip />
        </div>
        <ModeList />
        <SensorPanel />
        <PositionCard />
      </div>
    </div>
  );
}
