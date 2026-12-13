import { ConnectionPanel } from '@/components/ConnectionPanel';

export function Settings() {
  return (
    <div data-testid="settings" className="mx-auto flex w-full max-w-lg flex-col gap-4">
      <ConnectionPanel showRobot />
    </div>
  );
}
