const COURSE_IMAGE_ASSETS: Array<[string, string]> = [
  ['robotics', '/course-images/robotics.jpg'],
  ['html and css', '/course-images/html-css.jpg'],
  ['maintenance', '/course-images/maintenance.jpg'],
  ['troubleshooting', '/course-images/maintenance.jpg'],
  ['video editing', '/course-images/video-editing.jpg'],
  ['motion graphics', '/course-images/motion-graphics.jpg'],
  ['graphic design', '/course-images/graphic-design.jpg'],
  ['python', '/course-images/python-programming.jpg'],
  ['advanced level computer programming', '/course-images/advanced-programming.jpg'],
  ['advanced computer programming', '/course-images/advanced-programming.jpg'],
  ['computer programming', '/course-images/computer-programming.jpg'],
  ['integrated digital service delivery', '/course-images/integrated-digital-services.jpg'],
];

export function courseImageForTitle(title: string): string {
  const normalized = String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const match = COURSE_IMAGE_ASSETS.find(([key]) => normalized.includes(key));
  return match?.[1] || '';
}
