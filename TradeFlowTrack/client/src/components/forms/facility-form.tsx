import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { insertFacilitySchema } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

// Facility form schema - exclude auto-generated fields and ownerId (set by backend)
const facilityFormSchema = insertFacilitySchema.extend({
  name: z.string().min(1, "Facility name is required"),
  type: z.string().min(1, "Facility type is required"),
  address: z.string().min(1, "Address is required"),
}).omit({ ownerId: true, isApproved: true });

type FacilityFormData = z.infer<typeof facilityFormSchema>;

interface FacilityFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

export default function FacilityForm({ onSuccess, onCancel }: FacilityFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<FacilityFormData>({
    resolver: zodResolver(facilityFormSchema),
    defaultValues: {
      name: "",
      type: "",
      address: "",
      registrationNumber: "",
    },
  });

  const createFacility = useMutation({
    mutationFn: async (data: FacilityFormData) => {
      const response = await apiRequest("POST", "/api/facilities", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Facility registered successfully",
      });
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/facilities"] });
      onSuccess?.();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to register facility: " + error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (values: FacilityFormData) => {
    createFacility.mutate(values);
  };

  const facilityTypes = [
    { value: "farm", label: "Farm" },
    { value: "warehouse", label: "Warehouse" },
    { value: "processing_plant", label: "Processing Plant" },
    { value: "cold_storage", label: "Cold Storage" },
    { value: "packaging_facility", label: "Packaging Facility" },
    { value: "greenhouse", label: "Greenhouse" },
    { value: "nursery", label: "Nursery" },
    { value: "laboratory", label: "Laboratory" },
    { value: "other", label: "Other" },
  ];

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Facility Name</FormLabel>
              <FormControl>
                <Input
                  placeholder="Enter facility name"
                  data-testid="input-facility-name"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Facility Type</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger data-testid="select-facility-type">
                    <SelectValue placeholder="Select facility type..." />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {facilityTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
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
          name="address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Address</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="Enter complete facility address including city, state, and postal code"
                  data-testid="textarea-facility-address"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="registrationNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Registration Number (Optional)</FormLabel>
              <FormControl>
                <Input
                  placeholder="Enter official registration number if available"
                  data-testid="input-registration-number"
                  {...field}
                  value={field.value || ''}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex items-center space-x-4">
          <Button
            type="submit"
            disabled={createFacility.isPending}
            data-testid="button-register-facility"
          >
            {createFacility.isPending ? (
              <i className="fas fa-spinner fa-spin mr-2"></i>
            ) : null}
            Register Facility
          </Button>
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              data-testid="button-cancel-facility"
            >
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}