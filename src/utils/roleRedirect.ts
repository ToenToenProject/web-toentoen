export function getDashboardPathByRole(
  role?: string | null,
  user?: { email?: string | null; jobTitle?: string | null; workerId?: string | null } | null
): string {
  const roleUpper = (role || '').toUpperCase();
  const emailLower = (user?.email || '').toLowerCase();
  const jobTitleLower = (user?.jobTitle || '').toLowerCase();

  if (
    roleUpper === 'CEO' ||
    (roleUpper === 'C_LEVEL' &&
      (jobTitleLower.includes('ceo') ||
        jobTitleLower.includes('chief executive') ||
        emailLower === 'ig.ricky.jo@gmail.com'))
  ) {
    return '/ceo';
  }

  if (
    roleUpper === 'COO' ||
    roleUpper.includes('CMO') ||
    (roleUpper.includes('MARKETING') && !roleUpper.includes('SALES')) ||
    roleUpper.includes('C_LEVEL')
  ) {
    return '/coo';
  }

  if (
    roleUpper === 'SALES_SPV' ||
    roleUpper.includes('SALES_SUPERVISOR') ||
    (roleUpper.includes('SALES') && (roleUpper.includes('SPV') || roleUpper.includes('SUPERVISOR')))
  ) {
    return '/sales/supervisor';
  }

  if (roleUpper === 'SALES' || roleUpper.includes('SALES')) {
    return '/sales/staff';
  }

  if (
    roleUpper === 'MARKETING' ||
    roleUpper === 'MARKETING_SPV' ||
    roleUpper.includes('CONTENT_CREATOR') ||
    roleUpper.includes('SOCIAL') ||
    roleUpper.includes('SMM') ||
    roleUpper.includes('SOSMED')
  ) {
    return '/social-media';
  }

  if (
    roleUpper === 'ADMIN_SPV' ||
    roleUpper === 'SUPERVISOR_ADMIN' ||
    (roleUpper.includes('ADMIN') && (roleUpper.includes('SPV') || roleUpper.includes('SUPERVISOR')))
  ) {
    return '/admin/supervisor';
  }

  if (
    roleUpper === 'ADMIN' ||
    roleUpper === 'STAFF_ADMIN' ||
    roleUpper === 'STAFF' ||
    roleUpper.includes('CS') ||
    roleUpper.includes('SUPPORT')
  ) {
    return '/admin/staff';
  }

  if (
    roleUpper === 'BUSINESS_TEAM' ||
    roleUpper === 'IT_TEAM' ||
    roleUpper === 'DESIGN_TEAM' ||
    roleUpper === 'QA_TEAM' ||
    roleUpper === 'QA' ||
    roleUpper.includes('BUSINESS') ||
    roleUpper.includes('DESIGN')
  ) {
    return '/profile';
  }

  return '/profile';
}
