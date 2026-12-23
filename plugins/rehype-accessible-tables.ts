import { SKIP, visit } from 'unist-util-visit';
import type { Plugin, Transformer } from 'unified';
import type { Element, ElementContent, Root } from 'hast';

const isElement = (node: ElementContent | undefined, tag: string): node is Element =>
	node?.type === 'element' && node.tagName === tag;

const rowsOf = (table: Element): Element[] =>
	table.children
		.filter((child): child is Element => isElement(child, 'tbody'))
		.flatMap((tbody) => tbody.children.filter((row): row is Element => isElement(row, 'tr')));

const cellsOf = (row: Element): Element[] =>
	row.children.filter(
		(cell): cell is Element => isElement(cell, 'td') || isElement(cell, 'th')
	);

const precedingHeadingId = (siblings: ElementContent[], index: number): string | undefined => {
	for (let i = index - 1; i >= 0; i--) {
		const node = siblings[i];
		if (node?.type !== 'element') continue;
		if (/^h[2-6]$/.test(node.tagName) && typeof node.properties?.id === 'string') {
			return node.properties.id;
		}
		return undefined;
	}
	return undefined;
};

/**
 * Rehype plugin that makes Markdown tables usable on small screens and by screen readers.
 *
 * 1. Wraps each table in a focusable, labelled scroll region so wide tables scroll
 *    inside their box instead of widening the page.
 * 2. Names the table after the heading directly above it, when there is one.
 * 3. In two-column tables (name/description lists), marks the first cell of each
 *    row as its row header.
 */
export function rehypeAccessibleTables(): Plugin<[], Root> {
	const transformer: Transformer<Root> = (tree) => {
		visit(tree, 'element', (node, index, parent) => {
			if (node.tagName !== 'table' || typeof index !== 'number' || !parent) return;
			const headingId = precedingHeadingId(parent.children as ElementContent[], index);
			if (headingId) node.properties = { ...node.properties, ariaLabelledBy: headingId };

			const rows = rowsOf(node);
			if (rows.length > 0 && rows.every((row) => cellsOf(row).length === 2)) {
				for (const row of rows) {
					const first = cellsOf(row)[0];
					if (first) {
						first.tagName = 'th';
						first.properties = { ...first.properties, scope: 'row' };
					}
				}
			}

			const wrapper: Element = {
				type: 'element',
				tagName: 'div',
				properties: {
					className: ['table-scroll'],
					tabIndex: 0,
					role: 'region',
					ariaLabel: 'Table',
					...(headingId ? { ariaLabelledBy: headingId } : {}),
				},
				children: [node],
			};
			if (headingId) delete wrapper.properties.ariaLabel;
			parent.children[index] = wrapper;
			return SKIP;
		});
	};
	return function attacher() {
		return transformer;
	};
}
