import { createHash } from 'node:crypto';
import { AuditLogEntry, P2PRequest } from '../types.js';
import { evaluateRequestRisk } from './riskEngine.js';

// Pre-seeded initial in-flight requests demonstrating diverse stages, personas, and risk profiles
export const inMemoryRequests: P2PRequest[] = [
  {
    id: 'REQ-2026-108',
    trackingNumber: 'P2P-EK-2026-0108',
    requestType: 'Promotion',
    title: 'Promotion of First Officer Sarah Jenkins to Captain B777',
    status: 'In HR Ops Review',
    currentStepOwner: 'HR Operations (Fatima Al-Suwaidi)',
    department: 'Flight Operations',
    targetDepartment: 'Flight Operations',
    employeeId: 'EK-77341',
    employeeName: 'Sarah Jenkins',
    currentPositionId: 'POS-EK-102',
    currentPositionTitle: 'Senior First Officer B777',
    currentGrade: 9,
    targetPositionId: 'POS-EK-103',
    targetPositionTitle: 'Captain B777 (Command)',
    targetGrade: 11,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-FLT-2026-Q1',
    businessJustification: 'Sarah has completed all 5,000 command hours and passed simulator command board check ride with distinction. Vacancy POS-EK-103 needs immediate flight deck leadership.',
    attachments: ['Sarah_Jenkins_Sim_Assessment.pdf', 'Flight_Deck_Command_Log.pdf'],
    submittedBy: 'Capt. Tariq Al-Maktoum (Fleet Captain)',
    submittedAt: '2026-10-12T09:15:00Z',
    lastUpdatedAt: '2026-10-14T07:20:00Z',
    auditTrailCount: 4
  },
  {
    id: 'REQ-2026-109',
    trackingNumber: 'P2P-EK-2026-0109',
    requestType: 'Lateral Transfer',
    title: 'Lateral Transfer of David Chen to Emirates SkyCargo Logistics',
    status: 'In HR Ops Review',
    currentStepOwner: 'HR Operations Screening',
    department: 'Commercial',
    targetDepartment: 'Commercial',
    employeeId: 'EK-50192',
    employeeName: 'David Chen',
    currentPositionId: 'POS-EK-301',
    currentPositionTitle: 'Revenue Management Specialist',
    currentGrade: 7,
    targetPositionId: 'POS-EK-601',
    targetPositionTitle: 'Cargo Operations Controller',
    targetGrade: 7,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-CGO-2026-09',
    businessJustification: 'Optimization of cool-chain pharma logistics requires David Chen analytical revenue forecasting background. Zero grade differential.',
    attachments: ['David_Chen_Transfer_Agreement.pdf'],
    submittedBy: 'VP Commercial Strategy (Zaid)',
    submittedAt: '2026-10-13T11:00:00Z',
    lastUpdatedAt: '2026-10-14T08:00:00Z',
    auditTrailCount: 3
  },
  {
    id: 'REQ-2026-110',
    trackingNumber: 'P2P-EK-2026-0110',
    requestType: 'New Position',
    title: 'Creation of Base Maintenance Project Manager',
    status: 'Finance Budget Review',
    currentStepOwner: 'Finance Controller (Corporate Budget)',
    department: 'Engineering',
    targetDepartment: 'Engineering',
    targetPositionId: 'POS-EK-402',
    targetPositionTitle: 'Base Maintenance Project Manager',
    targetGrade: 10,
    hasBudgetApproval: false,
    businessJustification: 'Expansion of A350 fleet requires dedicated heavy maintenance dock project lead.',
    attachments: ['A350_Fleet_Induction_Plan.pdf'],
    submittedBy: 'Rashid Al-Blooshi (Maintenance Mgr)',
    submittedAt: '2026-10-13T16:30:00Z',
    lastUpdatedAt: '2026-10-14T06:45:00Z',
    auditTrailCount: 2
  },
  {
    id: 'REQ-2026-111',
    trackingNumber: 'P2P-EK-2026-0111',
    requestType: 'Lateral Transfer',
    title: 'Lateral Transfer of Farhan Saeed (Airport Ops to HR Business Partner)',
    status: 'Returned to Manager',
    currentStepOwner: 'Line Manager (Awaiting Correction)',
    department: 'Airport Operations',
    targetDepartment: 'HR',
    employeeId: 'EK-62914',
    employeeName: 'Farhan Saeed',
    currentPositionId: 'POS-EK-201',
    currentPositionTitle: 'Airport Services Duty Manager',
    currentGrade: 7,
    targetPositionId: 'POS-EK-501',
    targetPositionTitle: 'HR Business Partner - Cabin Crew',
    targetGrade: 8,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-HR-2026-44',
    businessJustification: 'Farhan seeking HR transition after 6 years in terminal ops leadership.',
    attachments: [],
    submittedBy: 'Terminal Operations Lead',
    submittedAt: '2026-10-10T14:00:00Z',
    lastUpdatedAt: '2026-10-11T16:00:00Z',
    auditTrailCount: 5
  },
  {
    id: 'REQ-2026-105',
    trackingNumber: 'P2P-EK-2026-0105',
    requestType: 'Lateral Transfer',
    title: 'Express Lane Transfer: Elena Rostova Reliability Lead',
    status: 'Express Lane Synced',
    currentStepOwner: 'ERP Core Synced',
    department: 'Engineering',
    targetDepartment: 'Engineering',
    employeeId: 'EK-71822',
    employeeName: 'Elena Rostova',
    currentPositionId: 'POS-EK-403',
    currentPositionTitle: 'Airframe Reliability Specialist',
    currentGrade: 8,
    targetPositionId: 'POS-EK-401',
    targetPositionTitle: 'Licensed Aircraft Engineer (Avionics B2)',
    targetGrade: 8,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-ENG-2026-01',
    businessJustification: 'Elena holds B2 dual avionics endorsement; transfer within Engineering line maintenance with pre-approved budgeted line.',
    attachments: ['Elena_B2_License_Certification.pdf', 'Budget_Clearance.pdf'],
    submittedBy: 'Technical Records Lead',
    submittedAt: '2026-10-11T08:00:00Z',
    lastUpdatedAt: '2026-10-11T18:00:00Z',
    auditTrailCount: 4
  },
  {
    id: 'REQ-2026-112',
    trackingNumber: 'P2P-EK-2026-0112',
    requestType: 'Lateral Transfer',
    title: 'Intra-Dept Flight Ops Fleet Shift: Capt. Tariq Al-Maktoum',
    status: 'In HR Ops Review',
    currentStepOwner: 'HR Operations Screening',
    department: 'Flight Operations',
    targetDepartment: 'Flight Operations',
    employeeId: 'EK-88210',
    employeeName: 'Capt. Tariq Al-Maktoum',
    currentPositionId: 'POS-EK-101',
    currentPositionTitle: 'First Officer A380',
    currentGrade: 8,
    targetPositionId: 'POS-EK-101',
    targetPositionTitle: 'First Officer A380 (Fleet B)',
    targetGrade: 8,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-FLT-2026-04',
    businessJustification: 'Rotational realignment within A380 long-haul fleet. Zero grade delta and confirmed budgeted establishment line.',
    attachments: ['A380_Type_Rating_Clearance.pdf'],
    submittedBy: 'Fleet Captain A380',
    submittedAt: '2026-10-14T05:30:00Z',
    lastUpdatedAt: '2026-10-14T08:15:00Z',
    auditTrailCount: 2
  },
  {
    id: 'REQ-2026-113',
    trackingNumber: 'P2P-EK-2026-0113',
    requestType: 'Promotion',
    title: 'Promotion to Passenger Services Lead: Amina Al-Nuaimi',
    status: 'In HR Ops Review',
    currentStepOwner: 'HR Operations Screening',
    department: 'Airport Operations',
    targetDepartment: 'Airport Operations',
    employeeId: 'EK-91024',
    employeeName: 'Amina Al-Nuaimi',
    currentPositionId: 'POS-EK-203',
    currentPositionTitle: 'Passenger Services Agent',
    currentGrade: 5,
    targetPositionId: 'POS-EK-203',
    targetPositionTitle: 'Passenger Services Lead',
    targetGrade: 6,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-DXB-T3-2026',
    businessJustification: 'Amina led DXB Terminal 3 premium services turnaround and demonstrated top customer satisfaction metric scores.',
    attachments: ['Amina_Performance_Review_Exceeds.pdf'],
    submittedBy: 'Airport Services Duty Manager',
    submittedAt: '2026-10-13T14:20:00Z',
    lastUpdatedAt: '2026-10-14T06:10:00Z',
    auditTrailCount: 3
  },
  {
    id: 'REQ-2026-114',
    trackingNumber: 'P2P-EK-2026-0114',
    requestType: 'New Position',
    title: 'Senior Hub Operations Controller (NCC)',
    status: 'Finance Budget Review',
    currentStepOwner: 'Finance Controller (Corporate Budget)',
    department: 'Airport Operations',
    targetDepartment: 'Airport Operations',
    targetPositionId: 'POS-EK-202',
    targetPositionTitle: 'Senior Hub Operations Controller',
    targetGrade: 8,
    hasBudgetApproval: false,
    businessJustification: 'Hub command expansion for winter peak wave operations.',
    attachments: [],
    submittedBy: 'Hub Control Director',
    submittedAt: '2026-10-14T07:00:00Z',
    lastUpdatedAt: '2026-10-14T07:45:00Z',
    auditTrailCount: 2
  },
  {
    id: 'REQ-2026-115',
    trackingNumber: 'P2P-EK-2026-0115',
    requestType: 'Lateral Transfer',
    title: 'Commercial Route Planning Analyst Placement',
    status: 'In HR Ops Review',
    currentStepOwner: 'HR Operations Screening',
    department: 'Commercial',
    targetDepartment: 'Commercial',
    employeeId: 'EK-41908',
    employeeName: 'Layla Mansoor',
    currentPositionId: 'POS-EK-303',
    currentPositionTitle: 'Senior Route Planning Analyst',
    currentGrade: 8,
    targetPositionId: 'POS-EK-302',
    targetPositionTitle: 'Senior Route Planning Analyst',
    targetGrade: 8,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-COM-2026-12',
    businessJustification: 'Lateral move into strategic network planning division to cover European corridor growth.',
    attachments: ['Commercial_Internal_Mobility_Form.pdf'],
    submittedBy: 'Senior VP Global Sales',
    submittedAt: '2026-10-14T04:15:00Z',
    lastUpdatedAt: '2026-10-14T08:30:00Z',
    auditTrailCount: 2
  },
  {
    id: 'REQ-2026-116',
    trackingNumber: 'P2P-EK-2026-0116',
    requestType: 'Promotion',
    title: 'Avionics Lead Promotion: Rashid Al-Blooshi',
    status: 'In HR Ops Review',
    currentStepOwner: 'Compensation Committee Docket',
    department: 'Engineering',
    targetDepartment: 'Engineering',
    employeeId: 'EK-33419',
    employeeName: 'Rashid Al-Blooshi',
    currentPositionId: 'POS-EK-401',
    currentPositionTitle: 'Licensed Aircraft Engineer (Avionics B2)',
    currentGrade: 8,
    targetPositionId: 'POS-EK-402',
    targetPositionTitle: 'Base Maintenance Project Manager',
    targetGrade: 10,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-ENG-2026-88',
    businessJustification: 'Rashid has successfully delivered four consecutive A380 C-checks with zero defects.',
    attachments: ['A380_Delivery_Certificates.pdf', 'Comp_Committee_Brief.pdf'],
    submittedBy: 'VP Aircraft Maintenance',
    submittedAt: '2026-10-12T13:00:00Z',
    lastUpdatedAt: '2026-10-14T09:00:00Z',
    auditTrailCount: 3
  },
  {
    id: 'REQ-2026-117',
    trackingNumber: 'P2P-EK-2026-0117',
    requestType: 'Lateral Transfer',
    title: 'HR Business Partner Movement: Marcus Weber',
    status: 'In HR Ops Review',
    currentStepOwner: 'HR Operations Screening',
    department: 'HR',
    targetDepartment: 'HR',
    employeeId: 'EK-10023',
    employeeName: 'Marcus Weber',
    currentPositionId: 'POS-EK-503',
    currentPositionTitle: 'Organizational Effectiveness Lead',
    currentGrade: 10,
    targetPositionId: 'POS-EK-503',
    targetPositionTitle: 'Group HR Process Architecture Lead',
    targetGrade: 10,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-HR-2026-01',
    businessJustification: 'Internal re-titling and scope alignment for Group HR Process Architecture initiative.',
    attachments: ['Marcus_Weber_Scope_Agreement.pdf'],
    submittedBy: 'Senior VP Human Resources',
    submittedAt: '2026-10-14T08:00:00Z',
    lastUpdatedAt: '2026-10-14T08:45:00Z',
    auditTrailCount: 2
  },
  {
    id: 'REQ-2026-118',
    trackingNumber: 'P2P-EK-2026-0118',
    requestType: 'Promotion',
    title: 'Promotion to Senior Talent Acquisition Specialist',
    status: 'In HR Ops Review',
    currentStepOwner: 'HR Operations Screening',
    department: 'HR',
    targetDepartment: 'HR',
    employeeId: 'EK-19402',
    employeeName: 'Fatima Al-Suwaidi',
    currentPositionId: 'POS-EK-501',
    currentPositionTitle: 'Talent Acquisition Specialist',
    currentGrade: 6,
    targetPositionId: 'POS-EK-502',
    targetPositionTitle: 'Senior Talent Acquisition Specialist',
    targetGrade: 7,
    hasBudgetApproval: true,
    budgetRefCode: 'BUD-HR-2026-19',
    businessJustification: 'Promotion following successful global pilot cadet recruitment campaign.',
    attachments: ['Fatima_Cadet_Hiring_Review.pdf'],
    submittedBy: 'Manager Talent Acquisition',
    submittedAt: '2026-10-14T07:30:00Z',
    lastUpdatedAt: '2026-10-14T09:10:00Z',
    auditTrailCount: 2
  }
];

// Initialize risk evaluation on initial requests
for (const req of inMemoryRequests) {
  req.riskPrediction = evaluateRequestRisk(req);
}

// In-memory prototype audit log with a verifiable SHA-256 hash chain.
// This detects accidental or unauthorized edits within the running process, but it is not durable or tamper-proof.
export const inMemoryAuditLog: AuditLogEntry[] = [
  {
    id: 'AUD-9901',
    timestamp: '2026-10-12T09:14:10Z',
    caseId: 'REQ-2026-108',
    trackingNumber: 'P2P-EK-2026-0108',
    actor: 'P2P Smart Rule Engine',
    actorRole: 'System Rule Engine',
    actionType: 'PRE_VALIDATION_PASSED',
    details: 'Pre-submission rule validation evaluated: 4/4 rules passed. Grade delta +2 (Grade 9 -> Grade 11), justification 158 chars, budget approved.',
    metadata: {
      rulesTriggered: ['RULE-01', 'RULE-02B', 'RULE-03', 'RULE-04', 'RULE-05']
    }
  },
  {
    id: 'AUD-9902',
    timestamp: '2026-10-12T09:14:55Z',
    caseId: 'REQ-2026-108',
    trackingNumber: 'P2P-EK-2026-0108',
    actor: 'Prototype Heuristic Risk Engine',
    actorRole: 'AI Risk Engine',
    actionType: 'RISK_SCORING_COMPUTED',
    details: 'Illustrative heuristic scores recorded for demonstration only. Feature contributions are rule explanations, not calibrated probabilities or computed SHAP values.',
    metadata: {
      returnRisk: 28,
      delayRisk: 38,
      shapSummary: 'Illustrative rule contributions only; not computed SHAP values.'
    }
  },
  {
    id: 'AUD-9903',
    timestamp: '2026-10-12T09:15:00Z',
    caseId: 'REQ-2026-108',
    trackingNumber: 'P2P-EK-2026-0108',
    actor: 'Capt. Tariq Al-Maktoum',
    actorRole: 'Line Manager',
    actionType: 'REQUEST_SUBMITTED',
    details: 'Request successfully submitted into Flight Operations People Queue for Sarah Jenkins command promotion.',
  },
  {
    id: 'AUD-9904',
    timestamp: '2026-10-13T16:29:40Z',
    caseId: 'REQ-2026-110',
    trackingNumber: 'P2P-EK-2026-0110',
    actor: 'P2P Smart Rule Engine',
    actorRole: 'System Rule Engine',
    actionType: 'PRE_VALIDATION_BLOCKED',
    details: 'Validation Blocked: Rule RULE-03 failed. New Position creation strictly requires hasBudgetApproval = true.',
    metadata: {
      rulesTriggered: ['RULE-03']
    }
  },
  {
    id: 'AUD-9905',
    timestamp: '2026-10-11T16:00:00Z',
    caseId: 'REQ-2026-111',
    trackingNumber: 'P2P-EK-2026-0111',
    actor: 'Fatima Al-Suwaidi',
    actorRole: 'HR Operations',
    actionType: 'RETURNED_TO_MANAGER',
    details: 'Returned request to Line Manager: "Target Grade 8 exceeds current employee Grade 7 for a Lateral Transfer request type. Please re-submit as Promotion or adjust target role."',
    metadata: {
      returnRisk: 88,
      delayRisk: 74,
      rulesTriggered: ['RULE-02A']
    }
  },
  {
    id: 'AUD-9906',
    timestamp: '2026-10-11T18:00:00Z',
    caseId: 'REQ-2026-105',
    trackingNumber: 'P2P-EK-2026-0105',
    actor: 'P2P Express Lane Orchestrator',
    actorRole: 'System Rule Engine',
    actionType: 'EXPRESS_LANE_ROUTED',
    details: 'Synthetic demonstration event: request identified as an expedited-review candidate. No external ERP synchronization is configured.',
    metadata: {
      returnRisk: 12,
      delayRisk: 8
    }
  }
];

const AUDIT_CHAIN_GENESIS = 'GENESIS';
let auditSequence = 0;
let auditChainHead = AUDIT_CHAIN_GENESIS;

function getAuditHashPayload(entry: AuditLogEntry) {
  return {
    id: entry.id,
    timestamp: entry.timestamp,
    caseId: entry.caseId,
    trackingNumber: entry.trackingNumber,
    actor: entry.actor,
    actorRole: entry.actorRole,
    actionType: entry.actionType,
    details: entry.details,
    metadata: entry.metadata ?? null,
    sequence: entry.sequence,
    previousHash: entry.previousHash
  };
}

function calculateAuditHash(entry: AuditLogEntry): string {
  return createHash('sha256')
    .update(JSON.stringify(getAuditHashPayload(entry)))
    .digest('hex');
}

// Give the bundled synthetic seed events a deterministic chain when the module loads.
for (const entry of inMemoryAuditLog) {
  auditSequence += 1;
  entry.sequence = auditSequence;
  entry.previousHash = auditChainHead;
  entry.entryHash = calculateAuditHash(entry);
  auditChainHead = entry.entryHash;
}

export function verifyAuditChain() {
  const ordered = [...inMemoryAuditLog].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
  let expectedPreviousHash = AUDIT_CHAIN_GENESIS;
  let expectedSequence = 1;
  let firstInvalidEntry: string | null = null;

  for (const entry of ordered) {
    if (
      entry.sequence !== expectedSequence ||
      entry.previousHash !== expectedPreviousHash ||
      !entry.entryHash ||
      calculateAuditHash(entry) !== entry.entryHash
    ) {
      firstInvalidEntry = entry.id;
      break;
    }
    expectedPreviousHash = entry.entryHash;
    expectedSequence += 1;
  }

  return {
    valid: firstInvalidEntry === null,
    algorithm: 'SHA-256',
    storage: 'in-memory',
    tamperEvident: true,
    durable: false,
    immutable: false,
    entriesChecked: ordered.length,
    latestSequence: ordered.length ? ordered[ordered.length - 1].sequence ?? 0 : 0,
    latestHash: ordered.length ? ordered[ordered.length - 1].entryHash ?? null : null,
    firstInvalidEntry
  };
}

export function logAuditEntry(entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'sequence' | 'previousHash' | 'entryHash'>): AuditLogEntry {
  auditSequence += 1;
  const newEntry: AuditLogEntry = {
    ...entry,
    id: `AUD-${auditSequence}-${Date.now()}`,
    timestamp: new Date().toISOString(),
    sequence: auditSequence,
    previousHash: auditChainHead
  };
  newEntry.entryHash = calculateAuditHash(newEntry);
  auditChainHead = newEntry.entryHash;
  inMemoryAuditLog.unshift(newEntry);
  return newEntry;
}
