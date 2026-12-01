import React from "react";
import { FoundationalHpcPdf } from "./FoundationalHpcPdf";
import { StudentInfoSummary } from "../services/hpcService";
import {
  HpcStudentProfile,
  HpcSessionAssessment,
  HpcAnnualSummary,
  HpcDynamicRubric,
  HpcDynamicActivity,
} from "../types/hpc";

export interface MiddleHpcPdfProps {
  student: StudentInfoSummary;
  schoolSettings?: any;
  profile?: HpcStudentProfile | null;
  session1?: HpcSessionAssessment | null;
  session2?: HpcSessionAssessment | null;
  annualSummary?: HpcAnnualSummary | null;
  attendance?: any;
  academicYear?: string;
  stageRubrics?: HpcDynamicRubric[];
  stageActivities?: HpcDynamicActivity[];
}

export function MiddleHpcPdf(props: MiddleHpcPdfProps) {
  return <FoundationalHpcPdf {...props} stageId="middle" />;
}
