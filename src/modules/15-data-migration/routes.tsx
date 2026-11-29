import type { RouteObject } from "react-router-dom";
import { MigrationUploadValidate } from "./screens/MigrationUploadValidate";
import { ValidationExceptionRegister } from "./screens/ValidationExceptionRegister";
import { ProjectUnitImportRun } from "./screens/ProjectUnitImportRun";
import { BookingApplicantImportRun } from "./screens/BookingApplicantImportRun";
import { DocumentBulkLinkRun } from "./screens/DocumentBulkLinkRun";
import { CutoverChecklist } from "./screens/CutoverChecklist";
import { Placeholder } from "./screens/Placeholder";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <MigrationUploadValidate /> },
  { path: "exceptions", element: <ValidationExceptionRegister /> },
  { path: "import/projects-units", element: <ProjectUnitImportRun /> },
  { path: "import/bookings", element: <BookingApplicantImportRun /> },
  { path: "import/documents", element: <DocumentBulkLinkRun /> },
  { path: "cutover", element: <CutoverChecklist /> },
  { path: "*", element: <Placeholder /> },
];
