/**
 * Builds a button that mirrors one of claude.ai's design-system (`data-cds`) buttons, so it
 * follows claude.ai's styling and themes without copying any CSS. Those buttons carry their
 * variant in their classes and `data-cds*` attributes, and come in two anatomies:
 * - layered (`cds-btn`): a background span holding the fill and press animation, then a content
 *   span (`data-cds-part="button-content"`) holding the icon and label;
 * - flat (the newer shell's `shell-button`): the icon and label sit directly in the button.
 * The caller puts its own icon and label into `content`.
 */
export function createMirroredButton(source: HTMLButtonElement) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = source.className
  for (const attribute of source.attributes) {
    if (attribute.name.startsWith('data-cds') || attribute.name === 'data-size') {
      button.setAttribute(attribute.name, attribute.value)
    }
  }

  const contentLayer = source.querySelector(':scope > [data-cds-part="button-content"]')
  if (!contentLayer) {
    return { button, content: button } as const
  }

  const background = document.createElement('span')
  background.className = contentLayer.previousElementSibling?.className ?? ''

  const content = document.createElement('span')
  content.className = contentLayer.className

  button.append(background, content)
  return { button, content } as const
}
