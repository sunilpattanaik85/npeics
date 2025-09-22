import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Filter, Download, Calendar, FileText, Building, User, Award } from "lucide-react";
import { format } from "date-fns";

interface SearchFilters {
  query: string;
  entityTypes: string[];
  dateFrom: string;
  dateTo: string;
  status: string;
  type: string;
  country: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

const initialFilters: SearchFilters = {
  query: '',
  entityTypes: ['applications', 'certificates', 'facilities', 'users'],
  dateFrom: '',
  dateTo: '',
  status: '',
  type: '',
  country: '',
  sortBy: 'createdAt',
  sortOrder: 'desc'
};

export default function AdvancedSearch() {
  const [filters, setFilters] = useState<SearchFilters>(initialFilters);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isSearchTriggered, setIsSearchTriggered] = useState(false);

  const updateFilter = (key: keyof SearchFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const toggleEntityType = (entityType: string) => {
    setFilters(prev => ({
      ...prev,
      entityTypes: prev.entityTypes.includes(entityType)
        ? prev.entityTypes.filter(type => type !== entityType)
        : [...prev.entityTypes, entityType]
    }));
  };

  const buildQueryParams = () => {
    const params = new URLSearchParams();
    if (filters.query) params.append('query', filters.query);
    if (filters.entityTypes.length > 0) params.append('entityTypes', filters.entityTypes.join(','));
    if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.append('dateTo', filters.dateTo);
    if (filters.status) params.append('status', filters.status);
    if (filters.type) params.append('type', filters.type);
    if (filters.country) params.append('country', filters.country);
    if (filters.sortBy) params.append('sortBy', filters.sortBy);
    if (filters.sortOrder) params.append('sortOrder', filters.sortOrder);
    return params.toString();
  };

  const { data: searchResults, isLoading, error } = useQuery<{
    applications: any[];
    certificates: any[];
    facilities: any[];
    users: any[];
    total: number;
  }>({
    queryKey: ['/api/search', buildQueryParams()],
    enabled: isSearchTriggered && Boolean(filters.query || filters.dateFrom || filters.dateTo || filters.status || filters.type || filters.country),
  });

  const handleSearch = () => {
    setIsSearchTriggered(true);
  };

  const handleReset = () => {
    setFilters(initialFilters);
    setIsSearchTriggered(false);
  };

  const exportResults = () => {
    if (!searchResults) return;
    
    // Helper function to escape CSV values
    const escapeCSV = (value: string | number | null | undefined): string => {
      if (value === null || value === undefined) return '';
      const stringValue = String(value);
      if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
        return `"${stringValue.replace(/"/g, '""')}"`;
      }
      return stringValue;
    };
    
    // Build CSV data with proper escaping
    const csvData = [
      ['Type', 'ID', 'Name/Number', 'Status', 'Date'],
      ...searchResults.applications.map(app => [
        escapeCSV('Application'), 
        escapeCSV(app.id), 
        escapeCSV(app.applicationNumber),
        escapeCSV(app.status),
        escapeCSV(format(new Date(app.createdAt), 'yyyy-MM-dd'))
      ]),
      ...searchResults.certificates.map(cert => [
        escapeCSV('Certificate'),
        escapeCSV(cert.id),
        escapeCSV(cert.certificateNumber),
        escapeCSV(cert.isActive ? 'Active' : 'Inactive'),
        escapeCSV(format(new Date(cert.createdAt), 'yyyy-MM-dd'))
      ]),
      ...searchResults.facilities.map(facility => [
        escapeCSV('Facility'),
        escapeCSV(facility.id),
        escapeCSV(facility.name),
        escapeCSV(facility.isApproved ? 'Approved' : 'Pending'),
        escapeCSV(format(new Date(facility.createdAt), 'yyyy-MM-dd'))
      ]),
      ...searchResults.users.map(user => [
        escapeCSV('User'),
        escapeCSV(user.id),
        escapeCSV(`${user.firstName} ${user.lastName}`),
        escapeCSV(user.role),
        escapeCSV(format(new Date(user.createdAt), 'yyyy-MM-dd'))
      ])
    ];
    
    // Fix: Use actual newline character, not literal '\\n'
    const csvContent = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `search-results-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
      case "rejected":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
      case "under_review":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
      case "pending_inspection":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
      case "submitted":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
      case "draft":
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold text-foreground">Advanced Search</h1>
                <p className="text-muted-foreground">
                  Search across applications, certificates, facilities, and users with advanced filtering.
                </p>
              </div>
            </div>

            {/* Search Form */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="h-5 w-5" />
                  Search Criteria
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Main Search */}
                <div className="flex gap-4">
                  <div className="flex-1">
                    <Input
                      placeholder="Search applications, certificates, facilities, users..."
                      value={filters.query}
                      onChange={(e) => updateFilter('query', e.target.value)}
                      data-testid="input-search-query"
                    />
                  </div>
                  <Button onClick={handleSearch} data-testid="button-search">
                    <Search className="h-4 w-4 mr-2" />
                    Search
                  </Button>
                  <Button variant="outline" onClick={handleReset} data-testid="button-reset">
                    Reset
                  </Button>
                </div>

                {/* Entity Types */}
                <div>
                  <label className="text-sm font-medium mb-2 block">Search In:</label>
                  <div className="flex gap-2 flex-wrap">
                    {[
                      { key: 'applications', label: 'Applications', icon: FileText },
                      { key: 'certificates', label: 'Certificates', icon: Award },
                      { key: 'facilities', label: 'Facilities', icon: Building },
                      { key: 'users', label: 'Users', icon: User }
                    ].map(({ key, label, icon: Icon }) => (
                      <Button
                        key={key}
                        variant={filters.entityTypes.includes(key) ? "default" : "outline"}
                        size="sm"
                        onClick={() => toggleEntityType(key)}
                        data-testid={`button-entity-${key}`}
                      >
                        <Icon className="h-4 w-4 mr-2" />
                        {label}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Advanced Filters Toggle */}
                <Button
                  variant="ghost"
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  data-testid="button-toggle-filters"
                >
                  <Filter className="h-4 w-4 mr-2" />
                  {showAdvancedFilters ? 'Hide' : 'Show'} Advanced Filters
                </Button>

                {/* Advanced Filters */}
                {showAdvancedFilters && (
                  <div className="space-y-4 pt-4 border-t">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-sm font-medium mb-1 block">Date From</label>
                        <Input
                          type="date"
                          value={filters.dateFrom}
                          onChange={(e) => updateFilter('dateFrom', e.target.value)}
                          data-testid="input-date-from"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium mb-1 block">Date To</label>
                        <Input
                          type="date"
                          value={filters.dateTo}
                          onChange={(e) => updateFilter('dateTo', e.target.value)}
                          data-testid="input-date-to"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium mb-1 block">Status</label>
                        <Select value={filters.status} onValueChange={(value) => updateFilter('status', value)}>
                          <SelectTrigger data-testid="select-status">
                            <SelectValue placeholder="All Statuses" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Statuses</SelectItem>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="submitted">Submitted</SelectItem>
                            <SelectItem value="under_review">Under Review</SelectItem>
                            <SelectItem value="pending_inspection">Pending Inspection</SelectItem>
                            <SelectItem value="approved">Approved</SelectItem>
                            <SelectItem value="rejected">Rejected</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-sm font-medium mb-1 block">Type</label>
                        <Select value={filters.type} onValueChange={(value) => updateFilter('type', value)}>
                          <SelectTrigger data-testid="select-type">
                            <SelectValue placeholder="All Types" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Types</SelectItem>
                            <SelectItem value="export_certificate">Export Certificate</SelectItem>
                            <SelectItem value="import_permit">Import Permit</SelectItem>
                            <SelectItem value="inspection">Inspection</SelectItem>
                            <SelectItem value="re_export">Re-Export</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="text-sm font-medium mb-1 block">Country</label>
                        <Input
                          placeholder="Country name..."
                          value={filters.country}
                          onChange={(e) => updateFilter('country', e.target.value)}
                          data-testid="input-country"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium mb-1 block">Sort By</label>
                        <Select value={filters.sortBy} onValueChange={(value) => updateFilter('sortBy', value)}>
                          <SelectTrigger data-testid="select-sort">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="createdAt">Date Created</SelectItem>
                            <SelectItem value="submittedAt">Date Submitted</SelectItem>
                            <SelectItem value="applicationNumber">Application Number</SelectItem>
                            <SelectItem value="status">Status</SelectItem>
                            <SelectItem value="type">Type</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Results */}
            {isSearchTriggered && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>
                      Search Results {searchResults && `(${searchResults.total} items)`}
                    </CardTitle>
                    {searchResults && searchResults.total > 0 && (
                      <Button variant="outline" onClick={exportResults} data-testid="button-export">
                        <Download className="h-4 w-4 mr-2" />
                        Export CSV
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className="space-y-4">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Skeleton key={i} className="h-16 w-full" />
                      ))}
                    </div>
                  ) : error ? (
                    <div className="text-center py-8 text-red-600">
                      Error performing search. Please try again.
                    </div>
                  ) : searchResults && searchResults.total > 0 ? (
                    <Tabs defaultValue="all" className="w-full">
                      <TabsList>
                        <TabsTrigger value="all">All ({searchResults.total})</TabsTrigger>
                        <TabsTrigger value="applications">
                          Applications ({searchResults.applications.length})
                        </TabsTrigger>
                        <TabsTrigger value="certificates">
                          Certificates ({searchResults.certificates.length})
                        </TabsTrigger>
                        <TabsTrigger value="facilities">
                          Facilities ({searchResults.facilities.length})
                        </TabsTrigger>
                        <TabsTrigger value="users">
                          Users ({searchResults.users.length})
                        </TabsTrigger>
                      </TabsList>

                      <TabsContent value="all" className="space-y-4">
                        {/* Combined results view */}
                        <div className="space-y-2">
                          {searchResults.applications.map((item) => (
                            <div key={`app-${item.id}`} className="flex items-center justify-between p-4 border rounded-lg">
                              <div className="flex items-center gap-3">
                                <FileText className="h-5 w-5 text-blue-600" />
                                <div>
                                  <h4 className="font-medium">Application {item.applicationNumber}</h4>
                                  <p className="text-sm text-muted-foreground">
                                    {item.type?.replace('_', ' ').toUpperCase()} - {item.commodity?.name}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <Badge className={getStatusColor(item.status)}>
                                  {item.status?.replace('_', ' ').toUpperCase()}
                                </Badge>
                                <span className="text-sm text-muted-foreground">
                                  {format(new Date(item.createdAt), 'MMM dd, yyyy')}
                                </span>
                              </div>
                            </div>
                          ))}
                          {searchResults.certificates.map((item) => (
                            <div key={`cert-${item.id}`} className="flex items-center justify-between p-4 border rounded-lg">
                              <div className="flex items-center gap-3">
                                <Award className="h-5 w-5 text-green-600" />
                                <div>
                                  <h4 className="font-medium">Certificate {item.certificateNumber}</h4>
                                  <p className="text-sm text-muted-foreground">{item.type}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <Badge className={item.isActive ? getStatusColor('approved') : getStatusColor('rejected')}>
                                  {item.isActive ? 'Active' : 'Inactive'}
                                </Badge>
                                <span className="text-sm text-muted-foreground">
                                  {format(new Date(item.createdAt), 'MMM dd, yyyy')}
                                </span>
                              </div>
                            </div>
                          ))}
                          {searchResults.facilities.map((item) => (
                            <div key={`facility-${item.id}`} className="flex items-center justify-between p-4 border rounded-lg">
                              <div className="flex items-center gap-3">
                                <Building className="h-5 w-5 text-purple-600" />
                                <div>
                                  <h4 className="font-medium">{item.name}</h4>
                                  <p className="text-sm text-muted-foreground">{item.type} - {item.address}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <Badge className={item.isApproved ? getStatusColor('approved') : getStatusColor('pending_inspection')}>
                                  {item.isApproved ? 'Approved' : 'Pending'}
                                </Badge>
                                <span className="text-sm text-muted-foreground">
                                  {format(new Date(item.createdAt), 'MMM dd, yyyy')}
                                </span>
                              </div>
                            </div>
                          ))}
                          {searchResults.users.map((item) => (
                            <div key={`user-${item.id}`} className="flex items-center justify-between p-4 border rounded-lg">
                              <div className="flex items-center gap-3">
                                <User className="h-5 w-5 text-orange-600" />
                                <div>
                                  <h4 className="font-medium">{item.firstName} {item.lastName}</h4>
                                  <p className="text-sm text-muted-foreground">{item.email} - {item.organizationName}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <Badge className={getStatusColor('approved')}>
                                  {item.role?.replace('_', ' ').toUpperCase()}
                                </Badge>
                                <span className="text-sm text-muted-foreground">
                                  {format(new Date(item.createdAt), 'MMM dd, yyyy')}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </TabsContent>

                      <TabsContent value="applications">
                        {/* Applications specific view */}
                        <div className="space-y-2">
                          {searchResults.applications.map((item) => (
                            <div key={item.id} className="flex items-center justify-between p-4 border rounded-lg">
                              <div>
                                <h4 className="font-medium">Application {item.applicationNumber}</h4>
                                <p className="text-sm text-muted-foreground">
                                  {item.type?.replace('_', ' ').toUpperCase()} - {item.commodity?.name}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {item.originCountry} → {item.destinationCountry}
                                </p>
                              </div>
                              <div className="text-right">
                                <Badge className={getStatusColor(item.status)}>
                                  {item.status?.replace('_', ' ').toUpperCase()}
                                </Badge>
                                <p className="text-sm text-muted-foreground mt-1">
                                  {format(new Date(item.createdAt), 'MMM dd, yyyy')}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </TabsContent>

                      <TabsContent value="certificates">
                        <div className="space-y-2">
                          {searchResults.certificates.map((item) => (
                            <div key={item.id} className="flex items-center justify-between p-4 border rounded-lg">
                              <div>
                                <h4 className="font-medium">Certificate {item.certificateNumber}</h4>
                                <p className="text-sm text-muted-foreground">{item.type}</p>
                                <p className="text-sm text-muted-foreground">
                                  Expires: {format(new Date(item.expiryDate), 'MMM dd, yyyy')}
                                </p>
                              </div>
                              <div className="text-right">
                                <Badge className={item.isActive ? getStatusColor('approved') : getStatusColor('rejected')}>
                                  {item.isActive ? 'Active' : 'Inactive'}
                                </Badge>
                                <p className="text-sm text-muted-foreground mt-1">
                                  {format(new Date(item.issuedDate), 'MMM dd, yyyy')}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </TabsContent>

                      <TabsContent value="facilities">
                        <div className="space-y-2">
                          {searchResults.facilities.map((item) => (
                            <div key={item.id} className="flex items-center justify-between p-4 border rounded-lg">
                              <div>
                                <h4 className="font-medium">{item.name}</h4>
                                <p className="text-sm text-muted-foreground">{item.type}</p>
                                <p className="text-sm text-muted-foreground">{item.address}</p>
                                {item.registrationNumber && (
                                  <p className="text-sm text-muted-foreground">Reg: {item.registrationNumber}</p>
                                )}
                              </div>
                              <div className="text-right">
                                <Badge className={item.isApproved ? getStatusColor('approved') : getStatusColor('pending_inspection')}>
                                  {item.isApproved ? 'Approved' : 'Pending'}
                                </Badge>
                                <p className="text-sm text-muted-foreground mt-1">
                                  {format(new Date(item.createdAt), 'MMM dd, yyyy')}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </TabsContent>

                      <TabsContent value="users">
                        <div className="space-y-2">
                          {searchResults.users.map((item) => (
                            <div key={item.id} className="flex items-center justify-between p-4 border rounded-lg">
                              <div>
                                <h4 className="font-medium">{item.firstName} {item.lastName}</h4>
                                <p className="text-sm text-muted-foreground">{item.email}</p>
                                {item.organizationName && (
                                  <p className="text-sm text-muted-foreground">{item.organizationName}</p>
                                )}
                                {item.phoneNumber && (
                                  <p className="text-sm text-muted-foreground">{item.phoneNumber}</p>
                                )}
                              </div>
                              <div className="text-right">
                                <Badge className={getStatusColor('approved')}>
                                  {item.role?.replace('_', ' ').toUpperCase()}
                                </Badge>
                                <p className="text-sm text-muted-foreground mt-1">
                                  {format(new Date(item.createdAt), 'MMM dd, yyyy')}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </TabsContent>
                    </Tabs>
                  ) : isSearchTriggered ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No results found. Try adjusting your search criteria.
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}