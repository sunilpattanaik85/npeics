import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import ExportCertificates from "@/pages/export-certificates";
import ImportPermits from "@/pages/import-permits";
import Inspections from "@/pages/inspections";
import Customers from "@/pages/customers";
import Facilities from "@/pages/facilities";
import Documents from "@/pages/documents";
import Billing from "@/pages/billing";
import Users from "@/pages/users";
import Applications from "@/pages/applications";
import Search from "@/pages/search";
import PRA from "@/pages/pra";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Switch>
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          <Route path="/" component={Dashboard} />
          <Route path="/applications" component={Applications} />
          <Route path="/export-certificates" component={ExportCertificates} />
          <Route path="/import-permits" component={ImportPermits} />
          <Route path="/inspections" component={Inspections} />
          <Route path="/customers" component={Customers} />
          <Route path="/facilities" component={Facilities} />
          <Route path="/documents" component={Documents} />
          <Route path="/billing" component={Billing} />
          <Route path="/users" component={Users} />
          <Route path="/search" component={Search} />
          <Route path="/pra" component={PRA} />
        </>
      )}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
