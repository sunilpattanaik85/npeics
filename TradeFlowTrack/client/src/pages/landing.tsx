import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-secondary/5 to-accent/5">
      <div className="flex flex-col items-center justify-center min-h-screen p-6">
        <div className="w-full max-w-4xl text-center space-y-8">
          {/* Logo and Title */}
          <div className="space-y-4">
            <div className="flex justify-center">
              <div className="w-20 h-20 bg-primary rounded-2xl flex items-center justify-center shadow-lg">
                <i className="fas fa-leaf text-primary-foreground text-3xl"></i>
              </div>
            </div>
            <div className="space-y-2">
              <h1 className="text-5xl font-bold text-foreground">NPEICS</h1>
              <p className="text-xl text-muted-foreground">
                National Plant Export & Import Certification System
              </p>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                Modernizing phytosanitary certification processes across African countries
                with streamlined digital solutions for export certificates, import permits, and inspections.
              </p>
            </div>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-3 gap-6 my-12">
            <Card className="p-6 hover:shadow-lg transition-shadow">
              <CardContent className="text-center space-y-3 p-0">
                <div className="w-12 h-12 bg-primary/10 rounded-lg mx-auto flex items-center justify-center">
                  <i className="fas fa-file-export text-primary text-xl"></i>
                </div>
                <h3 className="text-lg font-semibold">Export Certificates</h3>
                <p className="text-muted-foreground text-sm">
                  Digital phytosanitary certificates for plant exports with streamlined application and approval processes.
                </p>
              </CardContent>
            </Card>

            <Card className="p-6 hover:shadow-lg transition-shadow">
              <CardContent className="text-center space-y-3 p-0">
                <div className="w-12 h-12 bg-secondary/10 rounded-lg mx-auto flex items-center justify-center">
                  <i className="fas fa-file-import text-secondary text-xl"></i>
                </div>
                <h3 className="text-lg font-semibold">Import Permits</h3>
                <p className="text-muted-foreground text-sm">
                  Efficient import permit processing with integrated risk analysis and facility management.
                </p>
              </CardContent>
            </Card>

            <Card className="p-6 hover:shadow-lg transition-shadow">
              <CardContent className="text-center space-y-3 p-0">
                <div className="w-12 h-12 bg-accent/10 rounded-lg mx-auto flex items-center justify-center">
                  <i className="fas fa-search text-accent text-xl"></i>
                </div>
                <h3 className="text-lg font-semibold">Inspections</h3>
                <p className="text-muted-foreground text-sm">
                  Comprehensive inspection scheduling and management for regulatory compliance.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* CTA Section */}
          <div className="space-y-6">
            <Card className="p-8 bg-card/60 backdrop-blur-sm">
              <CardContent className="space-y-4 p-0">
                <h2 className="text-2xl font-bold">Ready to Get Started?</h2>
                <p className="text-muted-foreground">
                  Join the digital transformation of phytosanitary processes.
                  Sign in to access your certification dashboard.
                </p>
                <Button 
                  onClick={() => window.location.href = '/api/login'}
                  size="lg"
                  className="px-8 py-3 text-lg"
                  data-testid="button-login"
                >
                  <i className="fas fa-sign-in-alt mr-2"></i>
                  Sign In to Continue
                </Button>
              </CardContent>
            </Card>

            {/* Benefits */}
            <div className="grid md:grid-cols-2 gap-4 text-left max-w-2xl mx-auto">
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mt-0.5">
                  <i className="fas fa-check text-green-600 dark:text-green-400 text-xs"></i>
                </div>
                <div>
                  <p className="font-medium">Streamlined Processes</p>
                  <p className="text-sm text-muted-foreground">Reduce processing time and paperwork</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mt-0.5">
                  <i className="fas fa-check text-green-600 dark:text-green-400 text-xs"></i>
                </div>
                <div>
                  <p className="font-medium">International Standards</p>
                  <p className="text-sm text-muted-foreground">Compliant with global phytosanitary requirements</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mt-0.5">
                  <i className="fas fa-check text-green-600 dark:text-green-400 text-xs"></i>
                </div>
                <div>
                  <p className="font-medium">Real-time Tracking</p>
                  <p className="text-sm text-muted-foreground">Monitor application status and progress</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mt-0.5">
                  <i className="fas fa-check text-green-600 dark:text-green-400 text-xs"></i>
                </div>
                <div>
                  <p className="font-medium">Digital Certificates</p>
                  <p className="text-sm text-muted-foreground">Secure, verifiable electronic documents</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
