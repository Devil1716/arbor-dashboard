import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

import { useRobotStore } from '@/store/useRobotStore';

export const Status: React.FC = () => {
  const { cpuUsage, ramUsage, temperature, uptime } = useRobotStore();
  
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm">System Health</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-4">
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span>CPU Usage</span>
              <span>{Math.round(cpuUsage)}%</span>
            </div>
            <Progress value={cpuUsage} className="h-2" />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span>RAM Usage</span>
              <span>{Math.round(ramUsage)}%</span>
            </div>
            <Progress value={ramUsage} className="h-2" />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span>Temperature</span>
              <span>{Math.round(temperature)}°C</span>
            </div>
            <Progress value={temperature} max={100} className="h-2 [&>div]:bg-orange-500" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm">Nodes & Connections</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-3 text-sm">
          <div className="flex justify-between items-center">
            <span>ROS2 Node Health</span>
            <Badge variant="outline" className="text-green-500 border-green-500">Healthy</Badge>
          </div>
          <div className="flex justify-between items-center">
            <span>Arduino Connection</span>
            <Badge variant="outline" className="text-green-500 border-green-500">Connected</Badge>
          </div>
          <div className="flex justify-between items-center">
            <span>Uptime</span>
            <span className="font-mono text-muted-foreground">{uptime}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
