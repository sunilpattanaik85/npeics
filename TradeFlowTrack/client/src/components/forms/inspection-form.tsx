import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { insertInspectionSchema } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

// Form schema for HTML form inputs (strings)
const inspectionFormSchema = z.object({
  applicationId: z.string().min(1, "Application is required"),
  scheduledDate: z.string().min(1, "Scheduled date is required"),
  location: z.string().min(1, "Location is required"),
  status: z.string().default("scheduled"),
  findings: z.string().nullable().optional(),
  recommendations: z.string().nullable().optional(),
  isPassed: z.boolean().optional(),
});

export default function InspectionForm() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: applications } = useQuery<{
    applications: any[];
    total: number;
  }>({
    queryKey: ["/api/applications", { status: "pending_inspection" }],
  });

  const form = useForm<z.infer<typeof inspectionFormSchema>>({
    resolver: zodResolver(inspectionFormSchema),
    defaultValues: {
      applicationId: "",
      scheduledDate: "",
      location: "",
      status: "scheduled",
    },
  });

  const createInspection = useMutation({
    mutationFn: async (data: z.infer<typeof inspectionFormSchema>) => {
      const response = await apiRequest("POST", "/api/inspections", {
        ...data,
        scheduledDate: new Date(data.scheduledDate).toISOString(),
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Inspection scheduled successfully",
      });
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/inspections"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to schedule inspection: " + error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (values: z.infer<typeof inspectionFormSchema>) => {
    createInspection.mutate(values);
  };

  // Get minimum date (today)
  const today = new Date();
  const minDate = today.toISOString().split('T')[0];

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="applicationId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Application</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger data-testid="select-application">
                    <SelectValue placeholder="Select application to inspect..." />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {applications?.applications?.map((application: any) => (
                    <SelectItem key={application.id} value={application.id}>
                      {application.applicationNumber} - {application.commodity?.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="scheduledDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Scheduled Date</FormLabel>
                <FormControl>
                  <Input
                    type="datetime-local"
                    min={minDate}
                    data-testid="input-scheduled-date"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid="select-status">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Inspection Location</FormLabel>
              <FormControl>
                <Input
                  placeholder="Enter inspection location (facility address, farm location, etc.)"
                  data-testid="input-location"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="findings"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Initial Findings (Optional)</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="Any initial findings or notes..."
                  data-testid="textarea-findings"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="recommendations"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Recommendations (Optional)</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="Any recommendations or special instructions..."
                  data-testid="textarea-recommendations"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex items-center space-x-4">
          <Button
            type="submit"
            disabled={createInspection.isPending}
            data-testid="button-schedule-inspection"
          >
            {createInspection.isPending ? (
              <i className="fas fa-spinner fa-spin mr-2"></i>
            ) : null}
            Schedule Inspection
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => form.reset()}
            data-testid="button-cancel"
          >
            Cancel
          </Button>
        </div>
      </form>
    </Form>
  );
}
