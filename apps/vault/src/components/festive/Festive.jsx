import ChristmasTrees from './ChristmasTrees'
import Snowfall from './Snowfall'

// The Christmas touches that sit behind every page: snow and two small trees.
// The fairy lights hang from the top bar and from each world's bar (TopBar,
// CategoryBar). To take the season down, remove <Festive /> from Layout and
// <FairyLights /> from those two bars.
export default function Festive() {
  return (
    <>
      <Snowfall />
      <ChristmasTrees />
    </>
  )
}
