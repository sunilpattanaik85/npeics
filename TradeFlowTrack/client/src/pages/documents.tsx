import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Upload, Download, FileText, Image, Trash2, Filter, Search } from "lucide-react";

const uploadSchema = z.object({
  documentType: z.string().min(1, "Document type is required"),
  applicationId: z.string().optional(),
  facilityId: z.string().optional(),
  inspectionId: z.string().optional(),
});

type Document = {
  id: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  documentType: string;
  applicationId?: string;
  facilityId?: string;
  inspectionId?: string;
  uploadedBy: string;
  createdAt: string;
};

export default function Documents() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [filters, setFilters] = useState({
    documentType: "",
    applicationId: "",
    search: "",
  });

  const form = useForm<z.infer<typeof uploadSchema>>({
    resolver: zodResolver(uploadSchema),
    defaultValues: {
      documentType: "",
      applicationId: "",
      facilityId: "",
      inspectionId: "",
    },
  });

  // Fetch documents
  const { data: documents = [], isLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.applicationId) params.append("applicationId", filters.applicationId);
      const url = `/api/documents${params.toString() ? `?${params.toString()}` : ""}`;
      const response = await apiRequest("GET", url);
      return response.json();
    },
  });

  // Fetch applications for filtering
  const { data: applications = [] } = useQuery<any[]>({
    queryKey: ["/api/applications"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/applications?limit=100");
      const result = await response.json();
      return result.applications || [];
    },
  });

  // Document upload mutation
  const uploadMutation = useMutation({
    mutationFn: async (data: z.infer<typeof uploadSchema>) => {
      if (!selectedFile) throw new Error("No file selected");

      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("documentType", data.documentType);
      if (data.applicationId) formData.append("applicationId", data.applicationId);
      if (data.facilityId) formData.append("facilityId", data.facilityId);
      if (data.inspectionId) formData.append("inspectionId", data.inspectionId);

      const response = await fetch("/api/documents", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Upload failed");
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Document uploaded successfully",
      });
      setSelectedFile(null);
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Document delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const response = await apiRequest("DELETE", `/api/documents/${documentId}`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Document deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    
    const file = event.dataTransfer.files[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleUpload = (data: z.infer<typeof uploadSchema>) => {
    if (!selectedFile) {
      toast({
        title: "Error",
        description: "Please select a file to upload",
        variant: "destructive",
      });
      return;
    }

    // Ensure at least one association is provided
    if (!data.applicationId && !data.facilityId && !data.inspectionId) {
      toast({
        title: "Error",
        description: "Please select an application, facility, or inspection to associate this document with",
        variant: "destructive",
      });
      return;
    }

    uploadMutation.mutate(data);
  };

  const handleDownload = (documentId: string, fileName: string) => {
    window.open(`/api/documents/${documentId}/download`, "_blank");
  };

  const handleDelete = (documentId: string) => {
    deleteMutation.mutate(documentId);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith("image/")) return <Image className="h-4 w-4" />;
    return <FileText className="h-4 w-4" />;
  };

  const getDocumentTypeBadge = (type: string) => {
    const typeColors: Record<string, string> = {
      invoice: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
      packing_list: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
      lab_report: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300",
      certificate: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
      permit: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300",
      inspection_report: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
      other: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300",
    };

    return (
      <Badge className={typeColors[type] || typeColors.other}>
        {type.replace("_", " ").toUpperCase()}
      </Badge>
    );
  };

  // Filter documents based on search and filters
  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch = filters.search === "" || 
      doc.originalName.toLowerCase().includes(filters.search.toLowerCase()) ||
      doc.documentType.toLowerCase().includes(filters.search.toLowerCase());
    
    const matchesType = filters.documentType === "" || doc.documentType === filters.documentType;
    const matchesApplication = filters.applicationId === "" || doc.applicationId === filters.applicationId;
    
    return matchesSearch && matchesType && matchesApplication;
  });

  const canUpload = user?.role === "customer" || user?.role === "agent" || user?.role === "nppo_official" || user?.role === "admin";

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold text-foreground">Documents</h1>
                <p className="text-muted-foreground">
                  Manage certificates, permits, inspection reports, and supporting documents.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {/* Upload Section */}
              {canUpload && (
                <div className="xl:col-span-1">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Upload className="h-5 w-5" />
                        Upload Document
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Form {...form}>
                        <form onSubmit={form.handleSubmit(handleUpload)} className="space-y-4">
                          {/* File Upload Area */}
                          <div
                            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                              isDragging
                                ? "border-primary bg-primary/5"
                                : selectedFile
                                ? "border-green-500 bg-green-50 dark:bg-green-950"
                                : "border-gray-300 hover:border-gray-400 dark:border-gray-600 dark:hover:border-gray-500"
                            }`}
                            onDrop={handleDrop}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onClick={() => fileInputRef.current?.click()}
                            data-testid="file-upload-area"
                          >
                            <input
                              ref={fileInputRef}
                              type="file"
                              className="hidden"
                              onChange={handleFileSelect}
                              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.xls,.xlsx,.txt,.csv"
                              data-testid="file-input"
                            />
                            
                            {selectedFile ? (
                              <div className="space-y-2">
                                <div className="flex items-center justify-center gap-2">
                                  {getFileIcon(selectedFile.type)}
                                  <span className="font-medium">{selectedFile.name}</span>
                                </div>
                                <p className="text-sm text-muted-foreground">
                                  {formatFileSize(selectedFile.size)}
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                                <div>
                                  <p className="font-medium">Drop files here or click to browse</p>
                                  <p className="text-sm text-muted-foreground">
                                    Supports PDF, DOC, DOCX, JPG, PNG, XLS, CSV (max 10MB)
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>

                          <FormField
                            control={form.control}
                            name="documentType"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Document Type</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger data-testid="select-document-type">
                                      <SelectValue placeholder="Select document type..." />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="invoice">Invoice</SelectItem>
                                    <SelectItem value="packing_list">Packing List</SelectItem>
                                    <SelectItem value="lab_report">Lab Report</SelectItem>
                                    <SelectItem value="certificate">Certificate</SelectItem>
                                    <SelectItem value="permit">Permit</SelectItem>
                                    <SelectItem value="inspection_report">Inspection Report</SelectItem>
                                    <SelectItem value="other">Other</SelectItem>
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="applicationId"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Application (Optional)</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger data-testid="select-application">
                                      <SelectValue placeholder="Select application..." />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="none">No Application</SelectItem>
                                    {applications.map((app: any) => (
                                      <SelectItem key={app.id} value={app.id}>
                                        {app.applicationNumber} - {app.type}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <Button
                            type="submit"
                            className="w-full"
                            disabled={uploadMutation.isPending || !selectedFile}
                            data-testid="button-upload"
                          >
                            {uploadMutation.isPending ? "Uploading..." : "Upload Document"}
                          </Button>
                        </form>
                      </Form>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Documents List */}
              <div className={canUpload ? "xl:col-span-2" : "xl:col-span-3"}>
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Documents
                    </CardTitle>
                    
                    {/* Filters */}
                    <div className="flex flex-wrap gap-4 mt-4">
                      <div className="flex items-center gap-2">
                        <Search className="h-4 w-4" />
                        <Input
                          placeholder="Search documents..."
                          value={filters.search}
                          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                          className="w-48"
                          data-testid="input-search"
                        />
                      </div>
                      
                      <Select
                        value={filters.documentType}
                        onValueChange={(value) => setFilters({ ...filters, documentType: value })}
                      >
                        <SelectTrigger className="w-48" data-testid="filter-document-type">
                          <SelectValue placeholder="Filter by type..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Types</SelectItem>
                          <SelectItem value="invoice">Invoice</SelectItem>
                          <SelectItem value="packing_list">Packing List</SelectItem>
                          <SelectItem value="lab_report">Lab Report</SelectItem>
                          <SelectItem value="certificate">Certificate</SelectItem>
                          <SelectItem value="permit">Permit</SelectItem>
                          <SelectItem value="inspection_report">Inspection Report</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>

                      <Select
                        value={filters.applicationId}
                        onValueChange={(value) => setFilters({ ...filters, applicationId: value })}
                      >
                        <SelectTrigger className="w-48" data-testid="filter-application">
                          <SelectValue placeholder="Filter by application..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Applications</SelectItem>
                          {applications.map((app: any) => (
                            <SelectItem key={app.id} value={app.id}>
                              {app.applicationNumber}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </CardHeader>
                  
                  <CardContent>
                    {isLoading ? (
                      <div className="text-center py-8">Loading documents...</div>
                    ) : filteredDocuments.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        No documents found. {canUpload && "Upload your first document to get started."}
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Size</TableHead>
                            <TableHead>Application</TableHead>
                            <TableHead>Uploaded</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredDocuments.map((doc) => {
                            const application = applications.find(app => app.id === doc.applicationId);
                            return (
                              <TableRow key={doc.id} data-testid={`document-row-${doc.id}`}>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    {getFileIcon(doc.mimeType)}
                                    <span className="font-medium" data-testid={`document-name-${doc.id}`}>
                                      {doc.originalName}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell>{getDocumentTypeBadge(doc.documentType)}</TableCell>
                                <TableCell>{formatFileSize(doc.fileSize)}</TableCell>
                                <TableCell>
                                  {application ? (
                                    <span className="text-sm">
                                      {application.applicationNumber}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {new Date(doc.createdAt).toLocaleDateString()}
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleDownload(doc.id, doc.originalName)}
                                      data-testid={`button-download-${doc.id}`}
                                    >
                                      <Download className="h-4 w-4" />
                                    </Button>
                                    
                                    {(user?.role === "admin" || user?.role === "nppo_official") && (
                                      <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            data-testid={`button-delete-${doc.id}`}
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                          <AlertDialogHeader>
                                            <AlertDialogTitle>Delete Document</AlertDialogTitle>
                                            <AlertDialogDescription>
                                              Are you sure you want to delete "{doc.originalName}"? This action cannot be undone.
                                            </AlertDialogDescription>
                                          </AlertDialogHeader>
                                          <AlertDialogFooter>
                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                            <AlertDialogAction onClick={() => handleDelete(doc.id)}>
                                              Delete
                                            </AlertDialogAction>
                                          </AlertDialogFooter>
                                        </AlertDialogContent>
                                      </AlertDialog>
                                    )}
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}