import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useState, useRef, useEffect } from "react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { insertApplicationSchema } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Upload, FileText, Image, X } from "lucide-react";

const exportCertificateSchema = insertApplicationSchema.extend({
  type: z.literal("export_certificate"),
  commodityId: z.string().min(1, "Commodity is required"),
  quantity: z.string().min(1, "Quantity is required"),
  destinationCountry: z.string().min(1, "Destination country is required"),
  consigneeName: z.string().min(1, "Consignee name is required"),
  consigneeAddress: z.string().min(1, "Consignee address is required"),
}).omit({ applicantId: true, status: true, facilityId: true });

interface ExportCertificateFormProps {
  applicationId?: string | null;
}

export default function ExportCertificateForm({ applicationId }: ExportCertificateFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);
  const [uploadedDocuments, setUploadedDocuments] = useState<{ file: File; type: string }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: commodities } = useQuery<any[]>({
    queryKey: ["/api/commodities"],
  });

  // Load existing application data if editing
  const { data: existingApplication } = useQuery({
    queryKey: ["/api/applications", applicationId],
    enabled: !!applicationId,
  });


  const form = useForm<z.infer<typeof exportCertificateSchema>>({
    resolver: zodResolver(exportCertificateSchema),
    defaultValues: {
      type: "export_certificate",
      commodityId: "",
      quantity: "",
      unit: "kg",
      destinationCountry: "",
      consigneeName: "",
      consigneeAddress: "",
      portOfExit: "",
      transportMethod: "",
      specialRequirements: "",
    },
  });

  // Update form values when existing application data loads
  useEffect(() => {
    if (existingApplication && applicationId && typeof existingApplication === 'object') {
      const app = existingApplication as any;
      form.reset({
        type: "export_certificate",
        commodityId: app.commodityId || "",
        quantity: app.quantity || "",
        unit: app.unit || "kg",
        destinationCountry: app.destinationCountry || "",
        consigneeName: app.consigneeName || "",
        consigneeAddress: app.consigneeAddress || "",
        portOfExit: app.portOfExit || "",
        transportMethod: app.transportMethod || "",
        specialRequirements: app.specialRequirements || "",
      });
    }
  }, [existingApplication, applicationId, form]);

  const uploadDocuments = async (applicationId: string) => {
    const uploadPromises = uploadedDocuments.map(async ({ file, type }) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', type);
      formData.append('applicationId', applicationId);

      const response = await fetch("/api/documents", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Document upload failed");
      }

      return response.json();
    });

    return Promise.all(uploadPromises);
  };

  const createDraft = useMutation({
    mutationFn: async (data: z.infer<typeof exportCertificateSchema>) => {
      const response = await apiRequest("POST", "/api/applications", {
        ...data,
      });
      return response.json();
    },
    onSuccess: async (application) => {
      setCurrentDraftId(application.id);
      
      // Upload documents if any are selected
      if (uploadedDocuments.length > 0) {
        try {
          await uploadDocuments(application.id);
          toast({
            title: "Success",
            description: `Draft saved successfully with ${uploadedDocuments.length} document(s) uploaded`,
          });
          setUploadedDocuments([]); // Clear uploaded documents after success
        } catch (error: any) {
          toast({
            title: "Warning",
            description: `Draft saved but some documents failed to upload: ${error.message}`,
            variant: "destructive",
          });
        }
      } else {
        toast({
          title: "Success",
          description: "Draft saved successfully",
        });
      }
      
      // Invalidate all application queries to ensure UI updates everywhere
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications", { type: "export_certificate" }] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/status-overview"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to save draft: " + error.message,
        variant: "destructive",
      });
    },
  });

  const createAndSubmit = useMutation({
    mutationFn: async (data: z.infer<typeof exportCertificateSchema>) => {
      // First create the application
      const createResponse = await apiRequest("POST", "/api/applications", {
        ...data,
      });
      const application = await createResponse.json();
      
      // Upload documents if any are selected
      if (uploadedDocuments.length > 0) {
        await uploadDocuments(application.id);
      }
      
      // Then submit the application
      const submitResponse = await apiRequest("POST", `/api/applications/${application.id}/submit`);
      return submitResponse.json();
    },
    onSuccess: () => {
      const documentCount = uploadedDocuments.length;
      toast({
        title: "Success",
        description: documentCount > 0 
          ? `Application submitted for review with ${documentCount} document(s) uploaded`
          : "Application submitted for review",
      });
      form.reset();
      setCurrentDraftId(null);
      setUploadedDocuments([]);
      // Invalidate all application queries to ensure UI updates everywhere
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications", { type: "export_certificate" }] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/status-overview"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to submit application: " + error.message,
        variant: "destructive",
      });
    },
  });

  const submitDraft = useMutation({
    mutationFn: async (id: string) => {
      // Upload any remaining documents before submitting
      if (uploadedDocuments.length > 0) {
        await uploadDocuments(id);
      }
      
      const response = await apiRequest("POST", `/api/applications/${id}/submit`);
      return response.json();
    },
    onSuccess: () => {
      const documentCount = uploadedDocuments.length;
      toast({
        title: "Success",
        description: documentCount > 0 
          ? `Application submitted for review with ${documentCount} additional document(s) uploaded`
          : "Application submitted for review",
      });
      form.reset();
      setCurrentDraftId(null);
      setUploadedDocuments([]);
      // Invalidate all application queries to ensure UI updates everywhere
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications", { type: "export_certificate" }] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/status-overview"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to submit application: " + error.message,
        variant: "destructive",
      });
    },
  });

  const updateApplication = useMutation({
    mutationFn: async (data: z.infer<typeof exportCertificateSchema>) => {
      if (!applicationId) throw new Error("Application ID is required for update");
      
      const response = await apiRequest("PUT", `/api/applications/${applicationId}`, {
        ...data,
      });
      return response.json();
    },
    onSuccess: async (application) => {
      // Upload documents if any are selected
      if (uploadedDocuments.length > 0) {
        try {
          await uploadDocuments(application.id);
          toast({
            title: "Success",
            description: `Application updated successfully with ${uploadedDocuments.length} document(s) uploaded`,
          });
          setUploadedDocuments([]);
        } catch (error: any) {
          toast({
            title: "Warning",
            description: `Application updated but some documents failed to upload: ${error.message}`,
            variant: "destructive",
          });
        }
      } else {
        toast({
          title: "Success",
          description: "Application updated successfully",
        });
      }
      
      // Invalidate all application queries to ensure UI updates everywhere
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications", { type: "export_certificate" }] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/status-overview"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to update application: " + error.message,
        variant: "destructive",
      });
    },
  });

  const handleSaveDraft = () => {
    const values = form.getValues();
    const isValid = form.trigger();
    
    isValid.then((valid) => {
      if (valid) {
        if (applicationId) {
          // If editing, save as update
          updateApplication.mutate(values);
        } else {
          // If new application, save as draft
          createDraft.mutate(values);
        }
      }
    });
  };

  const updateAndSubmitApplication = useMutation({
    mutationFn: async (data: z.infer<typeof exportCertificateSchema>) => {
      if (!applicationId) throw new Error("Application ID is required for update and submit");
      
      // First update the application
      const updateResponse = await apiRequest("PUT", `/api/applications/${applicationId}`, {
        ...data,
      });
      const updatedApplication = await updateResponse.json();
      
      // Upload documents if any are selected
      if (uploadedDocuments.length > 0) {
        await uploadDocuments(updatedApplication.id);
      }
      
      // Then submit the application
      const submitResponse = await apiRequest("POST", `/api/applications/${applicationId}/submit`);
      return submitResponse.json();
    },
    onSuccess: () => {
      const documentCount = uploadedDocuments.length;
      toast({
        title: "Success",
        description: documentCount > 0 
          ? `Application submitted for review with ${documentCount} document(s) uploaded`
          : "Application submitted for review",
      });
      setUploadedDocuments([]);
      
      // Invalidate all application queries to ensure UI updates everywhere
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications", { type: "export_certificate" }] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/applications/status-overview"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to submit application: " + error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmitApplication = (values: z.infer<typeof exportCertificateSchema>) => {
    if (applicationId) {
      // If we have an applicationId, we're editing an existing application - update and submit
      updateAndSubmitApplication.mutate(values);
    } else if (currentDraftId) {
      // If we have a draft, submit it
      submitDraft.mutate(currentDraftId);
    } else {
      // If no draft, create and submit directly
      createAndSubmit.mutate(values);
    }
  };

  const handleCancel = () => {
    form.reset();
    setCurrentDraftId(null);
    setUploadedDocuments([]);
  };

  const handleAddDocument = (file: File, documentType: string) => {
    setUploadedDocuments(prev => [...prev, { file, type: documentType }]);
  };

  const handleRemoveDocument = (index: number) => {
    setUploadedDocuments(prev => prev.filter((_, i) => i !== index));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const getFileIcon = (file: File) => {
    if (file.type.startsWith("image/")) return <Image className="h-4 w-4" />;
    return <FileText className="h-4 w-4" />;
  };

  return (
    <Card className="mb-8">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>New Export Certificate Application</CardTitle>
          <Button variant="ghost" size="sm">
            <i className="fas fa-expand text-sm"></i>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitApplication)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="commodityId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Commodity Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-commodity">
                          <SelectValue placeholder="Select commodity type..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {commodities?.map((commodity: any) => (
                          <SelectItem key={commodity.id} value={commodity.id}>
                            {commodity.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity (kg)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter quantity"
                        type="number"
                        step="0.01"
                        data-testid="input-quantity"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="consigneeName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Consignee Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter consignee name"
                        data-testid="input-consignee-name"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="destinationCountry"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Destination Country</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-destination">
                          <SelectValue placeholder="Select destination..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="ethiopia">Ethiopia</SelectItem>
                        <SelectItem value="kenya">Kenya</SelectItem>
                        <SelectItem value="mozambique">Mozambique</SelectItem>
                        <SelectItem value="tanzania">Tanzania</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="consigneeAddress"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Consignee Address</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Enter full consignee address"
                      data-testid="textarea-consignee-address"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />


            <FormField
              control={form.control}
              name="specialRequirements"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Additional Requirements</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="Any special treatment or certification requirements..."
                      data-testid="textarea-requirements"
                      {...field}
                      value={field.value || ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Document Upload Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Supporting Documents</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="button-add-document"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Add Document
                </Button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.xls,.xlsx,.txt,.csv"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    // For now, default to "other" - in a real implementation, 
                    // you might want to show a dialog to select document type
                    handleAddDocument(file, "other");
                    e.target.value = ""; // Reset input
                  }
                }}
              />

              {uploadedDocuments.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-muted-foreground">Uploaded Documents</h4>
                  {uploadedDocuments.map((doc, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 border rounded-lg"
                      data-testid={`uploaded-document-${index}`}
                    >
                      <div className="flex items-center gap-3">
                        {getFileIcon(doc.file)}
                        <div>
                          <p className="font-medium text-sm">{doc.file.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatFileSize(doc.file.size)} • {doc.type.toUpperCase()}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveDocument(index)}
                        data-testid={`button-remove-document-${index}`}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                Upload supporting documents such as invoices, packing lists, or certificates.
                Supported formats: PDF, DOC, DOCX, JPG, PNG, XLS, CSV (max 10MB each)
              </p>
            </div>

            <div className="flex items-center space-x-4">
              <Button
                type="submit"
                disabled={createAndSubmit.isPending || submitDraft.isPending}
                data-testid="button-submit-application"
              >
                {(createAndSubmit.isPending || submitDraft.isPending) ? (
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                ) : null}
                {currentDraftId ? "Submit Application" : "Submit Application"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={createDraft.isPending}
                onClick={handleSaveDraft}
                data-testid="button-save-draft"
              >
                {createDraft.isPending ? (
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                ) : null}
                {currentDraftId ? "Update Draft" : "Save as Draft"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
