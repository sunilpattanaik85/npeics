import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";

export default function Sidebar() {
  const [location] = useLocation();
  const { user } = useAuth();

  const navigation = [
    {
      section: "Overview",
      items: [
        { name: "Dashboard", href: "/", icon: "fas fa-chart-line" },
        { name: "My Applications", href: "/applications", icon: "fas fa-tasks" },
        { name: "Advanced Search", href: "/search", icon: "fas fa-search-plus" },
      ]
    },
    {
      section: "Certification",
      items: [
        { name: "Export Certificates", href: "/export-certificates", icon: "fas fa-file-export" },
        { name: "Import Permits", href: "/import-permits", icon: "fas fa-file-import" },
        { name: "Inspections", href: "/inspections", icon: "fas fa-search" },
        { name: "Pest Risk Analysis", href: "/pra", icon: "fas fa-microscope" },
        { name: "Re-Export", href: "/re-export", icon: "fas fa-exchange-alt" },
      ]
    },
    {
      section: "Management",
      items: [
        { name: "Customers & Agents", href: "/customers", icon: "fas fa-users" },
        { name: "Facilities", href: "/facilities", icon: "fas fa-building" },
        { name: "Documents", href: "/documents", icon: "fas fa-folder" },
        { name: "Billing & Payments", href: "/billing", icon: "fas fa-credit-card" },
      ]
    },
    {
      section: "Administration",
      items: [
        { name: "User Management", href: "/users", icon: "fas fa-user-shield" },
        { name: "System Settings", href: "/settings", icon: "fas fa-cog" },
      ]
    }
  ];

  // Filter navigation based on user role
  const filteredNavigation = navigation.map(section => ({
    ...section,
    items: section.items.filter(item => {
      // Admin can see everything
      if (user?.role === 'admin') return true;
      
      // NPPO officials can see most things except user management
      if (user?.role === 'nppo_official') {
        return !item.href.includes('/users') && !item.href.includes('/settings');
      }
      
      // Customers have limited access  
      if (user?.role === 'customer') {
        const allowedPaths = ['/', '/applications', '/search', '/export-certificates', '/import-permits', '/facilities', '/documents'];
        return allowedPaths.includes(item.href);
      }
      
      // Agents can see most certification features including PRA
      if (user?.role === 'agent') {
        const allowedPaths = ['/', '/applications', '/search', '/export-certificates', '/import-permits', '/inspections', '/pra', '/facilities', '/documents', '/customers'];
        return allowedPaths.includes(item.href);
      }
      
      return true;
    })
  })).filter(section => section.items.length > 0);

  return (
    <aside className="w-64 bg-card border-r border-border">
      <nav className="p-4 space-y-2">
        {filteredNavigation.map((section) => (
          <div key={section.section} className="mb-6">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              {section.section}
            </h2>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const isActive = location === item.href || 
                  (item.href !== '/' && location.startsWith(item.href));
                
                return (
                  <li key={item.name}>
                    <a
                      href={item.href}
                      className={`flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors ${
                        isActive
                          ? 'text-primary bg-primary/10'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                      }`}
                      data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <i className={`${item.icon} text-sm`}></i>
                      <span className={isActive ? 'font-medium' : ''}>{item.name}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
