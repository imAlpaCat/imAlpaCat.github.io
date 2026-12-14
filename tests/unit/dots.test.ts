import { describe, expect, it } from 'vitest';
import { bitmap, pile, spritesTouch } from '../../src/motion/dots';

const P = 3;
const block = bitmap(['##', '##']);

describe('bitmap / pile', () => {
  it('按 # 取点，记下宽高', () => {
    expect(bitmap(['#.', '.#'])).toEqual({
      pts: [
        [0, 0],
        [1, 1],
      ],
      w: 2,
      h: 2,
    });
  });

  it('拼一丛仙人掌：底边对齐，中间空一列', () => {
    expect(pile(['#', '#'], ['#'])).toEqual(['#..', '#.#']);
  });
});

describe('碰撞 spritesTouch', () => {
  it('离得远：没碰上', () => {
    expect(spritesTouch(block, 0, 100, block, 50, 100, P)).toBe(false);
  });

  it('点和点重叠：碰上', () => {
    expect(spritesTouch(block, 0, 100, block, P, 100, P)).toBe(true);
  });

  it('外框相交、但点之间有空隙：不算碰上（看着没碰到就不会判死）', () => {
    // 一个只有左下角有点的 L 和一个只有右上角有点的块，外框重叠一格，点不重叠
    const lowerLeft = bitmap(['#..', '#..', '###']);
    const upperRight = bitmap(['#']);
    expect(spritesTouch(lowerLeft, 0, 9, upperRight, 2 * P, 3, P)).toBe(false);
    expect(spritesTouch(lowerLeft, 0, 9, upperRight, 2 * P, 9, P)).toBe(true);
  });

  it('跳得够高就躲过：底边在障碍顶上方', () => {
    expect(spritesTouch(block, 0, 100 - 2 * P - 1, block, 0, 100, P)).toBe(false);
  });
});
