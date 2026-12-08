import { assessmentQuestions, businessFunctions, industries } from "../../content";
import { ROI_DEFAULTS } from "../roi";
import { createStore, type Concept } from "../store";
import {
  INTAKE_DEFAULTS,
  isAssessmentAnswers,
  isChosenSlot,
  isFlowStep,
  isIntakeAnswers,
  isRoiInputs,
  type AssessmentAnswers,
  type ChosenSlot,
  type FlowStep,
  type IntakeAnswers,
} from "./index";
import type { RoiInputs } from "../roi";

/** The five persisted flow slices for one concept: keys are `bmtech:<concept>:<prefix><name>`. */
export function createFlowStores(concept: Concept, prefix = "") {
  const industryIds = industries.map((i) => i.id);
  const functionIds = businessFunctions.map((f) => f.id);
  const questionIds = assessmentQuestions.map((q) => q.id);
  return {
    step: createStore<FlowStep>({
      concept,
      name: `${prefix}step`,
      defaults: "roi",
      validate: isFlowStep,
    }),
    roi: createStore<RoiInputs>({
      concept,
      name: `${prefix}roi`,
      defaults: ROI_DEFAULTS,
      validate: isRoiInputs,
    }),
    intake: createStore<IntakeAnswers>({
      concept,
      name: `${prefix}intake`,
      defaults: INTAKE_DEFAULTS,
      validate: (x): x is IntakeAnswers => isIntakeAnswers(x, industryIds, functionIds),
    }),
    answers: createStore<AssessmentAnswers>({
      concept,
      name: `${prefix}answers`,
      defaults: {},
      validate: (x): x is AssessmentAnswers => isAssessmentAnswers(x, questionIds),
    }),
    slot: createStore<ChosenSlot | null>({
      concept,
      name: `${prefix}slot`,
      defaults: null,
      validate: isChosenSlot,
    }),
  };
}
