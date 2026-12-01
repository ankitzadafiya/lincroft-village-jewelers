import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { STORE_TOP_CATEGORIES } from '../../core/catalog/store-categories';
import { SITE_MEDIA_BY_KEY } from '../../core/catalog/site-media';
import { Category, ProductListItem } from '../../core/models';
import { CategoryService } from '../../core/services/category.service';
import { ProductService } from '../../core/services/product.service';
import { SeoService } from '../../core/services/seo.service';
import { SiteMediaService } from '../../core/services/site-media.service';
import { CategoryMosaicComponent } from '../../shared/components/category-mosaic/category-mosaic.component';
import { HeroTriptychComponent } from '../../shared/components/hero-triptych/hero-triptych.component';
import { ServicesHelpComponent } from '../../shared/components/services-help/services-help.component';
// import { CustomDesignFeatureComponent } from '../../shared/components/custom-design-feature/custom-design-feature.component';
import { LookTile, ShopTheLookComponent } from '../../shared/components/shop-the-look/shop-the-look.component';
import { HomeCollectionComponent } from '../../shared/components/home-collection/home-collection.component';
import { RingJourneyComponent } from '../../shared/components/ring-journey/ring-journey.component';
import { StoreGalleryComponent } from '../../shared/components/store-gallery/store-gallery.component';
import { DiamondShapesComponent } from '../../shared/components/diamond-shapes/diamond-shapes.component';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { AppIconComponent } from '../../shared/icons/lvj-icons';

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    CategoryMosaicComponent,
    HeroTriptychComponent,
    ServicesHelpComponent,
    // CustomDesignFeatureComponent,
    RingJourneyComponent,
    StoreGalleryComponent,
    DiamondShapesComponent,
    ShopTheLookComponent,
    HomeCollectionComponent,
    RevealDirective,
    AppIconComponent
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit {
  private readonly productsApi = inject(ProductService);
  private readonly categoriesApi = inject(CategoryService);
  private readonly seo = inject(SeoService);

  readonly heroCategories = signal<Category[]>([]);
  readonly bestSellers = signal<ProductListItem[]>([]);
  readonly arrivals = signal<ProductListItem[]>([]);
  readonly bestLoading = signal(true);
  readonly arrivalsLoading = signal(true);

  private readonly siteMedia = inject(SiteMediaService);

  /**
   * Video tile for a Site images slot. A custom upload replaces the default
   * video + its phone version + poster; the thumbnail is its own slot.
   */
  private lookMedia(slot: string): Pick<LookTile, 'src' | 'srcSmall' | 'poster' | 'thumb'> {
    const videoKey = `home.look.${slot}.video`;
    const custom = this.siteMedia.isCustom(videoKey);
    const def = SITE_MEDIA_BY_KEY[videoKey];
    return {
      src: this.siteMedia.url(videoKey),
      srcSmall: custom ? undefined : def?.defaultUrlSmall,
      poster: custom ? undefined : def?.defaultPoster,
      thumb: this.siteMedia.url(`home.look.${slot}.thumb`)
    };
  }

  /** Video feature 1 — lab-grown bridal. */
  readonly bridalTiles = computed<LookTile[]>(() => {
    this.siteMedia.overrides();
    return [
      {
        key: 'engagement',
        kicker: 'Lab-grown',
        title: 'Engagement rings',
        cta: 'Shop lab-grown engagement rings',
        path: '/ring',
        queryParams: { subcategory: 'ring-lab-grown-engagement-ring' },
        ...this.lookMedia('engagement'),
        thumbZoom: 1.25
      },
      {
        key: 'bands',
        kicker: 'Lab-grown',
        title: 'Wedding bands',
        cta: 'Shop lab-grown wedding bands',
        path: '/ring',
        queryParams: { subcategory: 'ring-lab-grown-wedding-band' },
        ...this.lookMedia('bands'),
        thumbZoom: 1.25
      }
    ];
  });

  /** Video feature 2 — everyday + silver with 24k gold plating (mirrored layout). */
  readonly everydayTiles = computed<LookTile[]>(() => {
    this.siteMedia.overrides();
    return [
      {
        key: 'everyday',
        kicker: 'Everyday',
        title: 'Everyday jewelry',
        cta: 'Shop everyday jewelry',
        path: '/shop',
        ...this.lookMedia('everyday'),
        thumbZoom: 1.4,
        focus: '60% 50%'
      },
      {
        key: 'silver-gold',
        kicker: 'Silver + 24k gold',
        title: 'Gold-plated silver',
        cta: 'Shop silver jewelry with 24k gold plating',
        path: '/silver-jewelry-with-24k-gold-plating',
        ...this.lookMedia('silver'),
        thumbZoom: 1.2
      }
    ];
  });

  readonly occasionPicks = computed(() => {
    this.siteMedia.overrides();
    return [
      {
        label: 'Lab-Grown tennis bracelet',
        hint: 'Tennis bracelet',
        alt: 'Lab-grown diamond tennis bracelet',
        image: this.siteMedia.url('home.occasion.tennis-bracelet'),
        imagePosition: 'center',
        route: '/bracelet',
        subcategory: 'bracelet-lab-grown-diamond-tennis-bracelet'
      },
      {
        label: 'Lab-Grown Diamond studs',
        hint: 'Stud earrings',
        alt: 'Lab-grown diamond stud earrings',
        image: this.siteMedia.url('home.occasion.studs'),
        imagePosition: 'center',
        route: '/earring',
        subcategory: 'earring-studs'
      },
      {
        label: 'Lab-Grown Diamond Cross',
        hint: 'Cross pendant',
        alt: 'Lab-grown diamond cross pendant',
        image: this.siteMedia.url('home.occasion.cross'),
        // the default photo needs a top crop; custom uploads are centred
        imagePosition: this.siteMedia.isCustom('home.occasion.cross') ? 'center' : '50% 18%',
        route: '/pendant',
        subcategory: 'pendant-lab-grown-diamond-cross'
      },
      {
        label: 'Lab-Grown Diamond Tennis Necklace',
        hint: 'Tennis necklace',
        alt: 'Lab-grown diamond tennis necklace',
        image: this.siteMedia.url('home.occasion.tennis-necklace'),
        imagePosition: 'center',
        route: '/necklace',
        subcategory: 'necklace-lab-grown-diamond-tennis-necklace'
      }
    ];
  });

  ngOnInit(): void {
    this.seo.set({
      title: 'Fine Jewelry & Custom Jewelry in Lincroft, NJ',
      description:
        'Lab-grown and natural diamond rings, earrings, pendants, necklaces, and bracelets at Lincroft Village Jewelers in Lincroft, New Jersey. Browse, save, and inquire.',
      path: '/',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Lincroft Village Jewelers',
        description:
          'Fine jewelry store in Lincroft, New Jersey offering lab-grown and natural diamond jewelry and custom design.',
        url: this.seo.absoluteUrl('/'),
        isPartOf: { '@id': `${this.seo.siteUrl}/#website` },
        about: { '@id': `${this.seo.siteUrl}/#store` }
      }
    });

    this.categoriesApi.list().pipe(
      switchMap(list => this.productsApi.enrichCategoryCounts(list))
    ).subscribe(list => {
      const bySlug = (slug: string) => list.find(c => c.slug === slug && !c.parentId);
      const picks = STORE_TOP_CATEGORIES.map(c => bySlug(c.slug)).filter((c): c is Category => !!c);
      this.heroCategories.set(
        picks.length
          ? picks
          : list.filter(c => !c.parentId && c.active).sort((a, b) => a.sortOrder - b.sortOrder)
      );
    });

    // Home shows four pieces per collection, chosen in Admin → Products (flags).
    this.productsApi.list({ bestSeller: true, pageSize: 4, sort: 'featured' }).subscribe({
      next: res => {
        this.bestSellers.set(res.data);
        this.bestLoading.set(false);
      },
      error: () => this.bestLoading.set(false)
    });
    this.productsApi.list({ newArrival: true, pageSize: 4, sort: 'newest' }).subscribe({
      next: res => {
        this.arrivals.set(res.data);
        this.arrivalsLoading.set(false);
      },
      error: () => this.arrivalsLoading.set(false)
    });
  }
}
