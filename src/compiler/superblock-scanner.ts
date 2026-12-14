import type { ISiYuanBlockNode } from "../types/slides-protocol"
import { ATTR_PAGE_LAYOUT } from "../types/slides-protocol"
import {
  cleanCardListItemMarkdown,
  extractImageUrl,
  isListItemNode,
} from "../utils/markdown-utils"
import { isListContainerType } from "./block-type-predicates"
import {
  detectSuperBlockImageLayout,
  extractSuperBlockWidthRatios,
  getContentChildren,
  isHorizontalSuperBlock,
  isImageBlock,
  isSuperBlock,
} from "./superblock-detection"
import type { ISuperBlockImageLayout } from "./superblock-detection"

export {
  cleanCardListItemMarkdown,
  detectSuperBlockImageLayout,
  extractImageUrl,
  extractSuperBlockWidthRatios,
  getContentChildren,
  isHorizontalSuperBlock,
  isImageBlock,
  isListItemNode,
  isSuperBlock,
}
export type { ISuperBlockImageLayout }

export interface ITagChangeRecord {
  blockId: string
  layout: "image-left" | "image-right"
  previousLayout?: string
  ratio?: string
}

/**
 * 遍历扫描块树，为图文超级块中的图片自动标记或自适应更新 custom-slides-layout="image-left" / "image-right"
 */
export function scanAndTagSuperBlocks(
  blocks: ISiYuanBlockNode[],
  onTagChange?: (record: ITagChangeRecord) => void,
): ITagChangeRecord[] {
  const changes: ITagChangeRecord[] = []

  function walk(nodes: ISiYuanBlockNode[]) {
    for (const node of nodes) {
      // 列表容器与列表项内部嵌套的超级块属于局部排版，绝不自动打标为整页 image-left / image-right
      if (isListContainerType(node.type) || isListItemNode(node)) {
        continue
      }

      const detected = detectSuperBlockImageLayout(node)
      if (detected) {
        const { imageNode, layout, ratio } = detected
        if (!imageNode.ial) {
          imageNode.ial = {}
        }

        const currentLayout = imageNode.ial[ATTR_PAGE_LAYOUT]
        const needLayoutUpdate = currentLayout !== layout

        if (needLayoutUpdate) {
          const record: ITagChangeRecord = {
            blockId: imageNode.id,
            layout,
            previousLayout: currentLayout,
            ratio,
          }
          imageNode.ial[ATTR_PAGE_LAYOUT] = layout
          changes.push(record)
          if (onTagChange) {
            onTagChange(record)
          }
        }
        continue
      }

      // 横向分栏超级块（如多栏列表超级块、双图并排超级块）的子树不参与整页图文自动打标；仅纵向 (row) 超级块可向下透传
      if (isSuperBlock(node) && isHorizontalSuperBlock(node)) {
        continue
      }

      if (node.children && node.children.length > 0) {
        walk(node.children)
      }
    }
  }

  walk(blocks)
  return changes
}

import {
  collectAllLeafListItems,
  detectListSuperBlock,
  extractFourComponentSuperBlock,
  extractListColumns,
  extractListSuperBlockItems,
  extractListUnits,
  findFourComponentSuperBlockInPage,
  isInvalidListSuperBlock,
  scanAndTagListSuperBlocks,
} from "./list-column-scanner"
import type {
  IExtractedListColumns,
  IFourComponentSuperBlockMatch,
  IListSuperBlockColumn,
  IListSuperBlockDetection,
  IListSuperBlockTagChange,
  IScanListSuperBlocksResult,
  ITrackedListSuperBlock,
} from "./list-column-scanner"

export {
  collectAllLeafListItems,
  detectListSuperBlock,
  extractFourComponentSuperBlock,
  extractListColumns,
  extractListSuperBlockItems,
  extractListUnits,
  findFourComponentSuperBlockInPage,
  isInvalidListSuperBlock,
  scanAndTagListSuperBlocks,
}
export type {
  IExtractedListColumns,
  IFourComponentSuperBlockMatch,
  IListSuperBlockColumn,
  IListSuperBlockDetection,
  IListSuperBlockTagChange,
  IScanListSuperBlocksResult,
  ITrackedListSuperBlock,
}
