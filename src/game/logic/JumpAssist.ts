export interface JumpTiming {
  coyoteTimeMs: number
  jumpBufferMs: number
}

/**
 * Помощь в прыжке, без которой платформер ощущается «деревянным»:
 * - coyote time — прыжок засчитывается ещё немного после схода с края;
 * - буфер прыжка — нажатие чуть раньше приземления не теряется.
 */
export class JumpAssist {
  private sinceGrounded = Infinity
  private sincePressed = Infinity

  /** Вызывать каждый кадр. Возвращает true, если в этом кадре нужно начать прыжок */
  update(
    deltaMs: number,
    grounded: boolean,
    pressed: boolean,
    timing: JumpTiming,
  ): boolean {
    this.sinceGrounded = grounded ? 0 : this.sinceGrounded + deltaMs
    this.sincePressed = pressed ? 0 : this.sincePressed + deltaMs

    if (
      this.sincePressed <= timing.jumpBufferMs &&
      this.sinceGrounded <= timing.coyoteTimeMs
    ) {
      // Прыжок использован: следующий — только после касания земли
      this.sincePressed = Infinity
      this.sinceGrounded = Infinity
      return true
    }
    return false
  }
}
