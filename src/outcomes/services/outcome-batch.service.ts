import type { PatternEvent } from "../../patterns/index.js";
import { OutcomeRepository } from "../repositories/outcome.repository.js";
import type {
  OutcomeBatchParams,
  OutcomeBatchServiceContract,
  OutcomeFailure,
  PatternOutcome,
} from "../types/index.js";
import { OutcomeService } from "./outcome.service.js";

const eventKey = (event: PatternEvent): string =>
  `${event.code}:${event.patternId}`;

export class OutcomeBatchService implements OutcomeBatchServiceContract {
  readonly failures: OutcomeFailure[] = [];

  constructor(
    private readonly service = new OutcomeService(),
    private readonly repository = new OutcomeRepository(),
  ) {}

  async calculateByEvents(
    params: OutcomeBatchParams,
  ): Promise<PatternOutcome[]> {
    this.failures.length = 0;
    const groups = new Map<string, PatternEvent[]>();
    for (const event of params.events) {
      const key = eventKey(event);
      const group = groups.get(key);
      if (group) {
        group.push(event);
      } else {
        groups.set(key, [event]);
      }
    }

    const outcomes: PatternOutcome[] = [];
    for (const events of groups.values()) {
      events.sort(
        (left, right) =>
          left.triggerDate.localeCompare(right.triggerDate) ||
          left.id.localeCompare(right.id),
      );
      for (let index = 0; index < events.length; index += 1) {
        const event = events[index]!;
        const klines = params.dailyKlinesByCode.get(event.code);
        if (!klines) {
          this.failures.push({
            patternEventId: event.id,
            code: event.code,
            triggerDate: event.triggerDate,
            message: "缺少对应 ETF 的日 K",
          });
          continue;
        }
        try {
          const outcome = this.service.calculate({
            patternEvent: event,
            dailyKlines: klines,
            previousSamePatternEvent:
              index > 0 ? events[index - 1] : undefined,
          });
          outcomes.push(await this.repository.upsert(outcome));
        } catch (error) {
          this.failures.push({
            patternEventId: event.id,
            code: event.code,
            triggerDate: event.triggerDate,
            message:
              error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    return outcomes;
  }
}
