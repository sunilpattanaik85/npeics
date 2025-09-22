import { Badge } from "@/components/ui/badge";

interface ApplicationCardProps {
  application: {
    id: string;
    applicationNumber: string;
    type: string;
    status: string;
    commodity?: {
      name: string;
    };
    applicant?: {
      organizationName?: string;
      firstName?: string;
      lastName?: string;
    };
    createdAt: string;
  };
  "data-testid"?: string;
}

export default function ApplicationCard({ 
  application, 
  "data-testid": testId 
}: ApplicationCardProps) {
  const getApplicationIcon = (type: string) => {
    switch (type) {
      case "export_certificate":
        return "fas fa-file-export";
      case "import_permit":
        return "fas fa-file-import";
      case "inspection":
        return "fas fa-search";
      case "re_export":
        return "fas fa-exchange-alt";
      default:
        return "fas fa-file-alt";
    }
  };

  const getApplicationTypeLabel = (type: string) => {
    switch (type) {
      case "export_certificate":
        return "Export Certificate";
      case "import_permit":
        return "Import Permit";
      case "inspection":
        return "Inspection Request";
      case "re_export":
        return "Re-Export";
      default:
        return "Application";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
        return "bg-green-100 text-green-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      case "under_review":
        return "bg-accent/20 text-accent";
      case "pending_inspection":
        return "bg-blue-100 text-blue-800";
      case "submitted":
        return "bg-blue-100 text-blue-800";
      case "draft":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "under_review":
        return "Under Review";
      case "pending_inspection":
        return "Pending Inspection";
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  const getApplicantName = (applicant: any) => {
    if (applicant?.organizationName) {
      return applicant.organizationName;
    }
    if (applicant?.firstName && applicant?.lastName) {
      return `${applicant.firstName} ${applicant.lastName}`;
    }
    return "Unknown Applicant";
  };

  const getTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) {
      return "Less than an hour ago";
    } else if (diffInHours < 24) {
      return `${diffInHours} hour${diffInHours !== 1 ? 's' : ''} ago`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays} day${diffInDays !== 1 ? 's' : ''} ago`;
    }
  };

  const iconColorClass = application.type === 'export_certificate' ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary';

  return (
    <div 
      className="flex items-center justify-between p-4 bg-muted/50 rounded-lg"
      data-testid={testId}
    >
      <div className="flex items-center space-x-3">
        <div className={`w-10 h-10 ${iconColorClass} rounded-lg flex items-center justify-center`}>
          <i className={`${getApplicationIcon(application.type)} text-sm`}></i>
        </div>
        <div>
          <p className="font-medium text-foreground" data-testid={`${testId}-title`}>
            {getApplicationTypeLabel(application.type)} - {application.commodity?.name || 'Unknown Commodity'}
          </p>
          <p className="text-sm text-muted-foreground" data-testid={`${testId}-details`}>
            {getApplicantName(application.applicant)} • {getTimeAgo(application.createdAt)}
          </p>
        </div>
      </div>
      <Badge 
        className={getStatusColor(application.status)}
        data-testid={`${testId}-status`}
      >
        {getStatusLabel(application.status)}
      </Badge>
    </div>
  );
}
