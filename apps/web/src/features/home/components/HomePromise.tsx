import { Link } from 'react-router-dom';
import { ArrowRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { demoTrustItems } from '../homeDemoContent';
import { HomeContainer } from './HomeContainer';

/**
 * Closing full-width soft botanical band on the home page (contrasts cleanly with the white reviews band above
 * and the dark primary footer below): combines the spa's promise and closing CTAs on the left with four trust
 * points on the right.
 */
export function HomePromise() {
  return (
    <section
      aria-labelledby="home-promise"
      className="bg-accent py-16 text-accent-foreground md:py-24"
    >
      <HomeContainer className="grid items-center gap-12 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <div className="space-y-6">
          <h2
            id="home-promise"
            className="font-heading text-3xl leading-[1.2] tracking-tight text-balance md:text-4xl"
          >
            Mỗi buổi chăm sóc là một <em className="pb-1 text-primary">khoảng lặng</em> được chuẩn
            bị riêng cho bạn
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground md:text-base">
            Chọn dịch vụ, khung giờ và kỹ thuật viên bạn muốn, mọi thứ còn lại để spa lo.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button asChild size="lg">
              <Link to="/services">
                Đặt lịch ngay <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-background/70">
              <Link to="/ai-assistant">Hỏi trợ lý AI</Link>
            </Button>
          </div>
        </div>
        <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
          {demoTrustItems.map(({ icon: Icon, title, description }) => (
            <li key={title} className="space-y-2 border-t border-primary/15 pt-5">
              <Icon className="size-6 text-primary" aria-hidden="true" />
              <p className="font-medium text-foreground">{title}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
            </li>
          ))}
        </ul>
      </HomeContainer>
    </section>
  );
}
