import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

export default function Header() {
  const { user } = useAuth();

  const getUserInitials = (user: any) => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user?.email) {
      return user.email[0].toUpperCase();
    }
    return 'U';
  };

  const getUserName = (user: any) => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    if (user?.firstName) {
      return user.firstName;
    }
    if (user?.email) {
      return user.email.split('@')[0];
    }
    return 'User';
  };

  const getUserRole = (role: string) => {
    switch (role) {
      case 'customer': return 'Customer';
      case 'agent': return 'Agent';
      case 'nppo_official': return 'NPPO Official';
      case 'admin': return 'Administrator';
      default: return 'User';
    }
  };

  return (
    <header className="bg-card border-b border-border shadow-sm">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <i className="fas fa-leaf text-primary-foreground text-lg"></i>
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">NPEICS</h1>
              <p className="text-xs text-muted-foreground">National Plant Export & Import Certification</p>
            </div>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <Button variant="ghost" size="sm" data-testid="button-notifications">
            <i className="fas fa-bell text-lg"></i>
          </Button>
          <div className="flex items-center space-x-3 border-l border-border pl-4">
            <div className="text-right">
              <p className="text-sm font-medium" data-testid="text-user-name">
                {getUserName(user)}
              </p>
              <p className="text-xs text-muted-foreground" data-testid="text-user-role">
                {getUserRole(user?.role || 'customer')}
              </p>
            </div>
            <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center">
              <span className="text-secondary-foreground text-sm font-medium" data-testid="text-user-initials">
                {getUserInitials(user)}
              </span>
            </div>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => window.location.href = '/api/logout'}
              data-testid="button-logout"
            >
              <i className="fas fa-sign-out-alt text-lg"></i>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
