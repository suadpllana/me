// Ids of everything added in Ascend: checklist items, subtasks, custom quests.
function addedIds(data) {
  const ids = new Set()
  for (const value of Object.values(data?.progress ?? {})) {
    if (!Array.isArray(value?.items)) continue
    for (const item of value.items) {
      ids.add(item.id)
      for (const step of item.steps ?? []) ids.add(step.id)
    }
  }
  for (const list of Object.values(data?.customTasks ?? {})) for (const task of list ?? []) ids.add(task.id)
  return ids
}

// Did anything in `prev` disappear from `next`, other than by being deleted
// (the app records deletions, see apps/ascend/src/data/merge.js)?
export function lostSomething(prev, next) {
  const now = addedIds(next)
  const deleted = new Set(Object.keys(next?.hiddenTasks ?? {}))
  for (const value of Object.values(next?.progress ?? {})) {
    for (const id of Object.keys(value?.removed ?? {})) deleted.add(id)
  }
  // Deleting an item takes its subtasks with it.
  for (const value of Object.values(prev?.progress ?? {})) {
    for (const item of Array.isArray(value?.items) ? value.items : []) {
      if (deleted.has(item.id)) for (const step of item.steps ?? []) deleted.add(step.id)
    }
  }
  return [...addedIds(prev)].some((id) => !now.has(id) && !deleted.has(id))
}
