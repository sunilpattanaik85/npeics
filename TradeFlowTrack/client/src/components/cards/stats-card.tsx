import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface StatsCardProps {
  title: string;
  value: number | string;
  change?: string;
  changeLabel?: string;
  icon: string;
  iconColor: "primary" | "secondary" | "accent" | "green";
  changeColor?: "green" | "red";
  isLoading?: boolean;
  "data-testid"?: string;
}

export default function StatsCard({
  title,
  value,
  change,
  changeLabel,
  icon,
  iconColor,
  changeColor = "green",
  isLoading,
  "data-testid": testId,
}: StatsCardProps) {
  const getIconColorClass = (color: string) => {
    switch (color) {
      case "primary":
        return "bg-primary/10 text-primary";
      case "secondary":
        return "bg-secondary/10 text-secondary";
      case "accent":
        return "bg-accent/10 text-accent";
      case "green":
        return "bg-green-100 text-green-600";
      default:
        return "bg-primary/10 text-primary";
    }
  };

  const getChangeColorClass = (color: string) => {
    switch (color) {
      case "green":
        return "text-green-600";
      case "red":
        return "text-red-600";
      default:
        return "text-green-600";
    }
  };

  if (isLoading) {
    return (
      <Card data-testid={testId}>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </div>
            <Skeleton className="w-12 h-12 rounded-lg" />
          </div>
          <div className="flex items-center mt-4">
            <Skeleton className="h-4 w-32" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm" data-testid={testId}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-muted-foreground text-sm font-medium">{title}</p>
            <p className="text-2xl font-bold text-foreground" data-testid={`${testId}-value`}>
              {value}
            </p>
          </div>
          <div className={`w-12 h-12 ${getIconColorClass(iconColor)} rounded-lg flex items-center justify-center`}>
            <i className={`${icon} text-xl`}></i>
          </div>
        </div>
        {change && changeLabel && (
          <div className="flex items-center mt-4 text-sm">
            <span className={`${getChangeColorClass(changeColor)} font-medium`}>
              {change}
            </span>
            <span className="text-muted-foreground ml-2">{changeLabel}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
