# NPEICS - National Plant Export & Import Certification System

## Overview

NPEICS is a comprehensive digital platform for managing phytosanitary certification processes across African countries. The system modernizes and streamlines the issuance and exchange of electronic phytosanitary certificates, ensuring compliance with international standards while expediting cross-border trade and minimizing pest and disease outbreak risks.

The application supports core phytosanitary processes including export certification, import permits, facility inspections, pest surveillance, and regulatory compliance management. It serves multiple user types including customers, agents, NPPO officials, and system administrators.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **React 18** with TypeScript for type safety and modern component patterns
- **Vite** as the build tool and development server for fast development experience
- **Wouter** for lightweight client-side routing instead of React Router
- **Tailwind CSS** with shadcn/ui component library for consistent, accessible UI components
- **TanStack Query** for server state management, caching, and API synchronization
- **React Hook Form** with Zod validation for robust form handling and schema validation

### Backend Architecture
- **Express.js** server with TypeScript for API endpoints and middleware
- **RESTful API design** with consistent error handling and logging
- **Session-based authentication** using Replit's OIDC integration
- **Role-based access control** supporting customer, agent, NPPO official, and admin roles
- **Structured route organization** separating authentication, dashboard, and resource endpoints

### Database Layer
- **PostgreSQL** as the primary database with Neon serverless hosting
- **Drizzle ORM** for type-safe database operations and migrations
- **Schema-driven development** with shared TypeScript types between frontend and backend
- **Session storage** using connect-pg-simple for persistent user sessions

### Authentication System
- **Replit OIDC integration** for secure user authentication
- **Passport.js strategy** for handling authentication flows
- **Session management** with PostgreSQL session store
- **User role management** with organization-based access control

### Data Models
The system implements a comprehensive schema supporting:
- **User management** with roles and organization associations
- **Facility registration** for farms, warehouses, and processing plants
- **Commodity management** with scientific classifications
- **Application workflow** supporting multiple certificate types
- **Inspection scheduling** and result tracking
- **Document management** for certificates and supporting files
- **Payment processing** integration for application fees

### API Design
- **Resource-based endpoints** following REST conventions
- **Consistent response formats** with proper HTTP status codes
- **Request validation** using Zod schemas
- **Error handling middleware** for graceful failure management
- **Logging and monitoring** for API request tracking

### UI/UX Architecture
- **Component composition** using shadcn/ui primitives
- **Responsive design** with mobile-first approach
- **Accessibility compliance** with ARIA labels and keyboard navigation
- **Form validation** with real-time feedback and error messages
- **Loading states** and optimistic updates for better user experience

## External Dependencies

### Database Services
- **Neon PostgreSQL** - Serverless PostgreSQL hosting with connection pooling
- **Drizzle Kit** - Database migration management and schema synchronization

### Authentication & Security
- **Replit Identity** - OIDC-based authentication provider
- **OpenID Client** - Standards-compliant OIDC implementation
- **Passport.js** - Authentication middleware for Express

### UI Component Libraries
- **Radix UI** - Comprehensive set of accessible, unstyled UI primitives
- **Shadcn/ui** - Pre-styled components built on Radix UI with Tailwind CSS
- **Lucide React** - Icon library for consistent iconography

### Development Tools
- **TypeScript** - Static type checking for both frontend and backend
- **ESBuild** - Fast bundling for production builds
- **PostCSS** - CSS processing with Tailwind CSS integration

### Runtime Dependencies
- **React Query** - Server state management and caching
- **Date-fns** - Date manipulation and formatting utilities
- **Class Variance Authority** - Utility for managing component variants
- **Zod** - Schema validation for forms and API requests

The architecture supports Trade Mark Africa's goal of standardizing phytosanitary certification systems across African countries, providing a scalable, adaptable, and replicable solution for modernizing agricultural trade processes.