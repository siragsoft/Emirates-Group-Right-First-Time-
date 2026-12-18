import { P2PRequest, RiskPrediction, RiskTier, ShapAttribution } from '../types.js';

export interface RiskInferenceInput {
  requestType: string;
  currentGrade?: number | null;
  targetGrade?: number | null;
  originDepartment: string;
  targetDepartment: string;
  hasBudgetApproval: boolean;
  businessJustification: string;
  hasAttachments?: boolean;
  historicalReturnsRate?: number; // reserved for a future validated model; unused in this simulator
}

/**
 * Deterministic Heuristic Risk Scoring Simulator
 * Produces illustrative rule-based risk indicators and feature-contribution labels; these are not computed SHAP values.
 * This is not a trained or calibrated machine-learning model; scores are not
 * validated probabilities and must not be used as an automated employment decision.
 */
export function predictRisk(input: RiskInferenceInput): RiskPrediction {
  const shapValues: ShapAttribution[] = [];

  // Illustrative starting scores for the demonstration only; not learned from historical data.
  let rawReturnScore = 18; // base risk percentage
  let rawDelayScore = 22; // base risk percentage

  const isCrossDepartment =
    Boolean(input.originDepartment && input.targetDepartment) &&
    input.originDepartment !== input.targetDepartment;

  const currentG = input.currentGrade != null ? Number(input.currentGrade) : 7;
  const targetG = input.targetGrade != null ? Number(input.targetGrade) : currentG;
  const gradeDelta = targetG - currentG;

  // Feature 1: Cross-Department Transfer
  if (isCrossDepartment) {
    const impact = 32;
    rawReturnScore += impact;
    rawDelayScore += 26;
    shapValues.push({
      feature: 'cross_department_transfer',
      displayName: 'Cross-Department Movement',
      value: `${input.originDepartment} → ${input.targetDepartment}`,
      impact: +32,
      impactType: 'increases_risk',
      explanation: '+32 illustrative score points: Cross-department requests may require additional coordination.'
    });
  } else {
    shapValues.push({
      feature: 'same_department_movement',
      displayName: 'Intra-Department Consistency',
      value: input.originDepartment || 'Same Department',
      impact: -12,
      impactType: 'decreases_risk',
      explanation: '-12 illustrative score points: Same-department movement is treated as a lower-complexity pattern.'
    });
    rawReturnScore -= 12;
    rawDelayScore -= 8;
  }

  // Feature 2: Missing Headcount Budget Signoff
  if (!input.hasBudgetApproval && (input.requestType === 'New Position' || input.requestType === 'Promotion')) {
    const impact = 38;
    rawReturnScore += impact;
    rawDelayScore += 34;
    shapValues.push({
      feature: 'missing_budget_signoff',
      displayName: 'Headcount Budget Authorization',
      value: 'Pending / Unverified',
      impact: +38,
      impactType: 'increases_risk',
      explanation: '+38 illustrative score points: Budget approval is missing for this request type; confirm the applicable policy.'
    });
  } else if (input.hasBudgetApproval) {
    rawReturnScore -= 15;
    rawDelayScore -= 18;
    shapValues.push({
      feature: 'verified_budget_approval',
      displayName: 'Headcount Budget Authorization',
      value: 'Verified by Finance',
      impact: -15,
      impactType: 'decreases_risk',
      explanation: '-15 illustrative score points: The request indicates budget approval; verify evidence in the customer system.'
    });
  }

  // Feature 3: Grade Leap / Grade Mismatch
  if (input.requestType === 'Promotion') {
    if (gradeDelta > 2) {
      rawReturnScore += 28;
      rawDelayScore += 35;
      shapValues.push({
        feature: 'grade_leap_exceeds_threshold',
        displayName: 'Substantial Grade Jump (> +2)',
        value: `+${gradeDelta} Grade Levels`,
        impact: +28,
        impactType: 'increases_risk',
        explanation: `+28 illustrative score points: A larger grade change may require additional human policy review.`
      });
    } else if (gradeDelta === 1) {
      rawReturnScore -= 8;
      rawDelayScore -= 10;
      shapValues.push({
        feature: 'standard_grade_ascension',
        displayName: 'Standard Grade Progression',
        value: '+1 Grade Level',
        impact: -8,
        impactType: 'decreases_risk',
        explanation: '-8% Risk: A single-grade step is treated as a lower-risk pattern in this demonstration rule set.'
      });
    }
  } else if (input.requestType === 'Lateral Transfer') {
    if (gradeDelta !== 0) {
      rawReturnScore += 45;
      rawDelayScore += 40;
      shapValues.push({
        feature: 'lateral_grade_discrepancy',
        displayName: 'Lateral Grade Discrepancy',
        value: `Target G${targetG} vs Current G${currentG}`,
        impact: +45,
        impactType: 'increases_risk',
        explanation: '+45% Risk: Grade mismatch is flagged for human review in this demonstration rule set.'
      });
    }
  }

  // Feature 4: Justification Quality & Character Count
  const justLen = (input.businessJustification || '').trim().length;
  if (justLen < 25) {
    rawReturnScore += 16;
    rawDelayScore += 14;
    shapValues.push({
      feature: 'terse_business_justification',
      displayName: 'Brief Business Justification',
      value: `${justLen} characters`,
      impact: +16,
      impactType: 'increases_risk',
      explanation: '+16 illustrative score points: A brief justification may not provide enough context for human review.'
    });
  } else if (justLen >= 60) {
    rawReturnScore -= 10;
    rawDelayScore -= 8;
    shapValues.push({
      feature: 'comprehensive_justification',
      displayName: 'Robust Business Justification',
      value: `${justLen} characters`,
      impact: -10,
      impactType: 'decreases_risk',
      explanation: '-10% Risk: A more detailed justification receives a lower illustrative risk score.'
    });
  }

  // Feature 5: Missing Attachments
  if (input.hasAttachments === false) {
    rawReturnScore += 20;
    rawDelayScore += 24;
    shapValues.push({
      feature: 'missing_jd_attachments',
      displayName: 'Supporting Documents / JD',
      value: 'No attachments found',
      impact: +20,
      impactType: 'increases_risk',
      explanation: '+20 illustrative score points: Missing supporting documents may require follow-up.'
    });
  }

  // Feature 6: Express Lane Eligibility
  const isLateralSameDept = input.requestType === 'Lateral Transfer' && !isCrossDepartment && gradeDelta === 0;
  if (isLateralSameDept && justLen >= 25) {
    rawReturnScore -= 25;
    rawDelayScore -= 30;
    shapValues.push({
      feature: 'express_lane_synergy',
      displayName: 'Express Lane Optimization',
      value: 'Zero-Discrepancy Lateral',
      impact: -25,
      impactType: 'decreases_risk',
      explanation: '-25% Risk: May be considered for expedited human review; no automatic approval is performed.'
    });
  }

  // Clamp illustrative heuristic scores to the display range; these are not calibrated probabilities.
  const returnRisk = Math.min(98, Math.max(3, Math.round(rawReturnScore)));
  const delayRisk = Math.min(98, Math.max(4, Math.round(rawDelayScore)));
  const compositeRiskScore = Math.round((returnRisk * 0.55) + (delayRisk * 0.45));

  let riskTier: RiskTier = 'Low';
  if (compositeRiskScore >= 65) {
    riskTier = 'High';
  } else if (compositeRiskScore >= 32) {
    riskTier = 'Medium';
  }

  // Generate actionable recommendation
  let recommendedAction = 'Standard HR Ops Screening Queue';
  const autoExpressLaneEligible = isLateralSameDept && compositeRiskScore < 25;

  if (autoExpressLaneEligible) {
    recommendedAction = 'Candidate for expedited human review; turnaround is not guaranteed.';
  } else if (riskTier === 'High') {
    if (!input.hasBudgetApproval) {
      recommendedAction = 'Pre-Screening Hold: Secure Finance Headcount clearance before routing to HR Ops.';
    } else if (isCrossDepartment) {
      recommendedAction = 'Inter-Department Mediation: Request releasing VP pre-approval to prevent return loop.';
    } else {
      recommendedAction = 'Senior HR Governance: Route to HR Business Partner for mandatory pre-submission alignment.';
    }
  } else if (riskTier === 'Medium') {
    recommendedAction = 'Proactive Attachment Reminder: Prompt manager to attach updated Job Description.';
  }

  // Illustrative cycle-time estimate derived from the heuristic score; not a service-level commitment.
  const predictedCycleDays = Number((1.5 + (compositeRiskScore / 100) * 8.5).toFixed(1));

  // Sort SHAP values by absolute impact descending
  shapValues.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  return {
    returnRisk,
    delayRisk,
    compositeRiskScore,
    riskTier,
    shapValues,
    recommendedAction,
    autoExpressLaneEligible,
    predictedCycleDays,
    confidence: 0 // Not calibrated; retained as zero for API compatibility.
  };
}

/**
 * Predict risk for an existing P2PRequest
 */
export function evaluateRequestRisk(req: P2PRequest): RiskPrediction {
  return predictRisk({
    requestType: req.requestType,
    currentGrade: req.currentGrade,
    targetGrade: req.targetGrade,
    originDepartment: req.department,
    targetDepartment: req.targetDepartment,
    hasBudgetApproval: req.hasBudgetApproval,
    businessJustification: req.businessJustification,
    hasAttachments: req.attachments && req.attachments.length > 0
  });
}
