## Summary

<!-- Briefly describe what changed and why. -->

## Type of Change

- [ ] Feature
- [ ] Bug fix
- [ ] Refactor / Performance
- [ ] Documentation / ADR
- [ ] CI / Infrastructure

## Contract & Schema Checklist

- [ ] API contract changes reflected in `docs/api-contract.md` (if applicable)
- [ ] Prisma migration generated and tested (if `schema.prisma` changed)
- [ ] No secrets or `.env` files committed

## Verification

- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test:unit`
- [ ] `pnpm test:integration`
- [ ] `pnpm build`
