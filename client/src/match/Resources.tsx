import { Fragment } from "preact";
import { resourceCard, type ResourceInPlay } from "@kingsbridge/shared";
import { PipIcon } from "../components/Symbols.tsx";

interface Props {
  resources: readonly ResourceInPlay[];
  /** Resources that can be clicked now. */
  isActive: (resource: ResourceInPlay) => boolean;
  /** Resources that will be tapped, or that are picked for an effect. */
  marked: readonly number[];
  onClick: (resource: ResourceInPlay) => void;
}

export function Resources({ resources, isActive, marked, onClick }: Props) {
  if (resources.length === 0) return <p class="resources empty">No resources in play</p>;
  return (
    <div class="resources">
      {resources.map((resource) => {
        const card = resourceCard(resource);
        const { id } = resource.card;
        return (
          <button
            key={id}
            class={`resource-chip ${resource.tapped ? "tapped" : ""} ${marked.includes(id) ? "marked" : ""}`}
            data-resource={id}
            disabled={!isActive(resource)}
            aria-pressed={marked.includes(id)}
            title={`${card.name}${resource.tapped ? " (tapped)" : ""}`}
            onClick={() => onClick(resource)}
          >
            {card.gives.map((type, i) => (
              <Fragment key={i}>
                {card.choice && i > 0 && <small>or</small>}
                <PipIcon type={type} />
              </Fragment>
            ))}
          </button>
        );
      })}
    </div>
  );
}
