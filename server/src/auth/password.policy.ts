export const PASSWORD_RULE_TEXT =
  '비밀번호는 8자 이상이며, 영문 대문자·숫자·특수문자를 각각 1개 이상 포함해야 합니다.';

const MAX_LENGTH = 64; // bcrypt는 72바이트 이후를 무시하므로 상한을 둔다

// 통과하면 null, 실패하면 사용자에게 보여 줄 문구를 돌려준다.
export function validatePassword(password: unknown): string | null {
  if (typeof password !== 'string' || password.length === 0) {
    return '비밀번호를 입력해주세요.';
  }
  if (password.length < 8) return '비밀번호는 8자 이상이어야 합니다.';
  if (password.length > MAX_LENGTH)
    return `비밀번호는 ${MAX_LENGTH}자 이하여야 합니다.`;
  if (!/[A-Z]/.test(password)) return '영문 대문자를 1개 이상 포함해야 합니다.';
  if (!/[0-9]/.test(password)) return '숫자를 1개 이상 포함해야 합니다.';
  if (!/[^A-Za-z0-9\s]/.test(password))
    return '특수문자를 1개 이상 포함해야 합니다.';
  return null;
}
